using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Nook.Api.Services;

namespace Nook.Api.Tests;
public class ApplePushTests
{
    [Fact]
    public async Task SendsSignedHttp2AlertToFixedAppleHostAndReusesJwt()
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?> {
            ["ApplePush:TeamId"]="TESTTEAM",["ApplePush:KeyId"]="TESTKEY",
            ["ApplePush:PrivateKey"]=key.ExportPkcs8PrivateKeyPem(),
            ["ApplePush:BundleId"]="com.argoe.nook.native",["ApplePush:Environment"]="development"
        }).Build();
        using var handler = new Capture();
        using var client = new HttpClient(handler);
        var service = new ApplePushSender(config,new Factory(client));
        var endpoint="apns:development:"+new string('a',64);
        await service.SendAsync(endpoint,"Meal plan","Dinner","/plans",default);
        await service.SendAsync(endpoint,"Chore","Task","/us",default);
        Assert.Equal(2,handler.Records.Count);
        var first=handler.Records[0];
        Assert.Equal("api.sandbox.push.apple.com",first.Uri.Host);
        Assert.Equal("/3/device/"+new string('a',64),first.Uri.AbsolutePath);
        Assert.Equal(HttpVersion.Version20,first.Version);
        Assert.Equal("com.argoe.nook.native",first.Topic);
        Assert.Equal("alert",first.Type);
        Assert.Equal(first.Jwt,handler.Records[1].Jwt);
        var parts=first.Jwt.Split('.');
        Assert.Equal(3,parts.Length);
        Assert.True(key.VerifyData(Encoding.ASCII.GetBytes(parts[0]+"."+parts[1]),Decode(parts[2]),HashAlgorithmName.SHA256,DSASignatureFormat.IeeeP1363FixedFieldConcatenation));
        using var payload=JsonDocument.Parse(first.Body);
        Assert.Equal("Meal plan",payload.RootElement.GetProperty("aps").GetProperty("alert").GetProperty("title").GetString());
        await Assert.ThrowsAsync<InvalidOperationException>(()=>service.SendAsync("apns:production:"+new string('a',64),"a","b","/",default));
        await Assert.ThrowsAsync<InvalidOperationException>(()=>service.SendAsync("https://example.test","a","b","/",default));
        handler.Status=HttpStatusCode.Gone;
        await Assert.ThrowsAsync<ApplePushExpiredException>(()=>service.SendAsync(endpoint,"a","b","/",default));
    }
    private static byte[] Decode(string s) => Convert.FromBase64String(s.Replace('-','+').Replace('_','/').PadRight((s.Length+3)/4*4,'='));
    private sealed class Factory(HttpClient client): IHttpClientFactory {public HttpClient CreateClient(string name)=>client;}
    private sealed class Capture:HttpMessageHandler {
        public HttpStatusCode Status=HttpStatusCode.OK;
        public List<(Uri Uri,Version Version,string Topic,string Type,string Jwt,string Body)> Records = [];
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage req,CancellationToken ct) {
            Records.Add((req.RequestUri!,req.Version,req.Headers.GetValues("apns-topic").Single(),req.Headers.GetValues("apns-push-type").Single(),req.Headers.Authorization!.Parameter!,await req.Content!.ReadAsStringAsync(ct)));
            return new HttpResponseMessage(Status);
        }
    }
}
