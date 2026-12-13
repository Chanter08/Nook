using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Nook.Api.Services;

public sealed class ApplePushSender(IConfiguration config, IHttpClientFactory clients)
{
    private readonly object gate = new();
    private string? jwt;
    private DateTimeOffset issued;
    public static bool Configured(IConfiguration c) =>
        new[]{"TeamId","KeyId","PrivateKey","BundleId","Environment"}.All(k=>!string.IsNullOrWhiteSpace(c["ApplePush:"+k])) &&
        c["ApplePush:Environment"] is "development" or "production";
    public static bool IsNative(string endpoint) => endpoint.StartsWith("apns:", StringComparison.Ordinal);
    public static bool ValidToken(string? token) => token is {Length: >= 32 and <= 256} && token.Length%2==0 && token.All(Uri.IsHexDigit);
    private static string B64(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+','-').Replace('/','_');
    private string ProviderToken()
    {
        lock(gate)
        {
            var now = DateTimeOffset.UtcNow;
            if(jwt is not null && now-issued<TimeSpan.FromMinutes(45)) return jwt;
            using var key = ECDsa.Create();
            key.ImportFromPem(config["ApplePush:PrivateKey"]!.Replace("\\n","\n"));
            var header = B64(JsonSerializer.SerializeToUtf8Bytes(new {alg="ES256",kid=config["ApplePush:KeyId"]}));
            var payload = B64(JsonSerializer.SerializeToUtf8Bytes(new {iss=config["ApplePush:TeamId"],iat=now.ToUnixTimeSeconds()}));
            var unsigned = header+"."+payload;
            jwt = unsigned+"."+B64(key.SignData(Encoding.ASCII.GetBytes(unsigned),HashAlgorithmName.SHA256,DSASignatureFormat.IeeeP1363FixedFieldConcatenation));
            issued=now;
            return jwt;
        }
    }
    public async Task SendAsync(string endpoint,string title,string body,string url,CancellationToken ct)
    {
        if(!Configured(config)) throw new InvalidOperationException("Apple Push is not configured.");
        var parts=endpoint.Split(':');
        if(parts.Length!=3 || parts[0]!="apns" || parts[1] is not ("development" or "production") || !ValidToken(parts[2])) throw new InvalidOperationException("Invalid Apple push registration.");
        if(parts[1]!=config["ApplePush:Environment"]) throw new InvalidOperationException("Apple push environment does not match server.");
        var host=parts[1]=="development"?"api.sandbox.push.apple.com":"api.push.apple.com";
        using var request=new HttpRequestMessage(HttpMethod.Post,"https://"+host+"/3/device/"+parts[2]) {Version=HttpVersion.Version20,VersionPolicy=HttpVersionPolicy.RequestVersionExact};
        request.Headers.Authorization=new AuthenticationHeaderValue("bearer",ProviderToken());
        request.Headers.TryAddWithoutValidation("apns-topic",config["ApplePush:BundleId"]);
        request.Headers.TryAddWithoutValidation("apns-push-type","alert");
        request.Headers.TryAddWithoutValidation("apns-priority","10");
        request.Headers.TryAddWithoutValidation("apns-expiration",DateTimeOffset.UtcNow.AddHours(2).ToUnixTimeSeconds().ToString());
        request.Content=new StringContent(JsonSerializer.Serialize(new {aps=new {alert=new {title,body},sound="default"},url}),Encoding.UTF8,"application/json");
        using var response=await clients.CreateClient("apple-push").SendAsync(request,ct);
        if(response.StatusCode==HttpStatusCode.Gone) throw new ApplePushExpiredException();
        if(!response.IsSuccessStatusCode) throw new HttpRequestException("APNs rejected notification: "+(int)response.StatusCode);
    }
}
public sealed class ApplePushExpiredException : Exception {}
