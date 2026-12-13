using FirebaseAdmin;
using FirebaseAdmin.Messaging;
using Google.Apis.Auth.OAuth2;
using Nook.Api.Models;

namespace Nook.Api.Services;

// Store native registrations in the existing subscription/delivery tables using
// a non-HTTPS discriminator. The web registration endpoint rejects this scheme.
public sealed class NativePushSender(IConfiguration config) {
 public const string Prefix="native:fcm:";
 private readonly object gate=new();
 private FirebaseApp? app;
 public static bool IsNative(PushSubscription s)=>s.Endpoint.StartsWith(Prefix,StringComparison.Ordinal);
 public static bool Configured(IConfiguration c)=>!string.IsNullOrWhiteSpace(c["Firebase:ProjectId"]);
 private FirebaseApp GetApp() {
  lock(gate) {
   if(app is not null)return app;
   if(!Configured(config))throw new InvalidOperationException("Firebase not configured");
   app=FirebaseApp.Create(new AppOptions {ProjectId=config["Firebase:ProjectId"],Credential=GoogleCredential.GetApplicationDefault()},"nook-native");
   return app;
  }
 }
 public async Task SendAsync(PushSubscription device,string title,string body,string url,string key,CancellationToken ct) {
  if(!IsNative(device))throw new ArgumentException("Expected native device");
  // Deliberately omit private household content from the external transport.
  var kind=key.Split(':',2)[0];
  if(kind is not ("meal" or "chore" or "pantry" or "event"))kind="test";
  var opaqueKey=kind+":"+Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(key)));
  var message=new Message {
   Token=device.Endpoint[Prefix.Length..],
   Data=new Dictionary<string,string> {
    ["subscriptionId"]=device.Id.ToString(),["title"]="Nook reminder",
    ["body"]="You have a household reminder. Open Nook to view it.",
    ["route"]=url,["key"]=opaqueKey
   },
   Android=new AndroidConfig {Priority=Priority.High,TimeToLive=TimeSpan.FromHours(2)}
  };
  await FirebaseMessaging.GetMessaging(GetApp()).SendAsync(message,ct);
 }
}
