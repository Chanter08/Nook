using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.Models;
using Nook.Api.Services;
namespace Nook.Api.Endpoints;

public static class PushEndpoints {
 public sealed record Keys(string P256dh,string Auth);
 public sealed record NativeRegisterRequest(string Token,Prefs Preferences);
 public sealed record NativeTokenRequest(string Token);
 public sealed record RegisterRequest(string Endpoint,Keys Keys);
 public sealed record Prefs(bool MealsEnabled,bool ChoresEnabled,bool EventsEnabled,bool PantryEnabled,int ReminderHour,bool? HouseholdEnabled=null);

 public static IEndpointRouteBuilder MapPushEndpoints(this IEndpointRouteBuilder app) {
  var g=app.MapGroup("/api/push");
  g.MapGet("/public-key",(IConfiguration c) => string.IsNullOrWhiteSpace(c["WebPush:PublicKey"])
   ? Results.Problem("Web Push is not configured.",statusCode:503)
   : Results.Ok(new { publicKey=c["WebPush:PublicKey"] }));
  g.MapPost("/subscriptions",Register);
  g.MapPost("/native/android",RegisterNative);
  g.MapPut("/native/android/{id:guid}/token",RotateNative);
  g.MapGet("/subscriptions/{id:guid}",Read);
  g.MapPut("/subscriptions/{id:guid}",Save);
  g.MapDelete("/subscriptions/{id:guid}",Delete);
  g.MapPost("/subscriptions/{id:guid}/test",Test);
  return app;
 }
 private static object View(PushSubscription s) => new { s.Id,s.MealsEnabled,s.ChoresEnabled,s.EventsEnabled,s.PantryEnabled,s.HouseholdEnabled,s.ReminderHour };
 private static bool Authorized(HttpRequest req,PushSubscription s) {
  var value=req.Headers["X-Push-Token"].ToString();
  return value.Length==s.AccessToken.Length &&
   CryptographicOperations.FixedTimeEquals(System.Text.Encoding.UTF8.GetBytes(value), System.Text.Encoding.UTF8.GetBytes(s.AccessToken));
 }
 // Avoid allowing an unauthenticated caller to turn the API into an arbitrary HTTPS POST proxy.
 private static bool IsKnownPushGateway(string host) {
  return host.Equals("fcm.googleapis.com",StringComparison.OrdinalIgnoreCase) ||
   host.Equals("fcmregistrations.googleapis.com",StringComparison.OrdinalIgnoreCase) ||
   host.EndsWith(".push.services.mozilla.com",StringComparison.OrdinalIgnoreCase) ||
   host.EndsWith(".push.apple.com",StringComparison.OrdinalIgnoreCase) ||
   host.EndsWith(".notify.windows.com",StringComparison.OrdinalIgnoreCase) ||
   host.EndsWith(".wns.windows.com",StringComparison.OrdinalIgnoreCase);
 }
 // Ties the device to whoever is signed in on it, so signing it out also stops its reminders.
 private static void Claim(PushSubscription s,HttpContext http) { if(http.Member() is {} member) s.SessionId=member.SessionId; }
 private static async Task<IResult> Register(RegisterRequest data,HttpContext http,NookDbContext db,IConfiguration config,CancellationToken ct) {
  if(new[]{"WebPush:PublicKey","WebPush:PrivateKey","WebPush:Subject"}.Any(k=>string.IsNullOrWhiteSpace(config[k])))
   return Results.Problem("Web Push is not configured.",statusCode:503);
  if(data.Keys is null || !Uri.TryCreate(data.Endpoint,UriKind.Absolute,out var uri) ||
   uri.Scheme!="https" || !IsKnownPushGateway(uri.Host) || data.Endpoint.Length>2000 || string.IsNullOrWhiteSpace(data.Keys.P256dh) ||
   string.IsNullOrWhiteSpace(data.Keys.Auth) || data.Keys.P256dh.Length>512 || data.Keys.Auth.Length>256)
   return Results.BadRequest(new { message="Invalid push subscription." });
  var s=await db.PushSubscriptions.SingleOrDefaultAsync(x=>x.Endpoint==data.Endpoint,ct);
  if(s is null) {
   s=new PushSubscription { Id=Guid.NewGuid(),CreatedAtUtc=DateTime.UtcNow };
   db.PushSubscriptions.Add(s);
  }
  s.Endpoint=data.Endpoint; s.P256dh=data.Keys.P256dh; s.Auth=data.Keys.Auth;
  s.AccessToken=Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
  Claim(s,http);
  await db.SaveChangesAsync(ct);
  return Results.Ok(new { s.Id,token=s.AccessToken,preferences=View(s) });
 }
 private static bool ValidNativeToken(string? token) => token is { Length: >= 20 and <= 800 } && token.All(c=>char.IsAsciiLetterOrDigit(c)||c is ':' or '-' or '_');
 private static async Task<IResult> RegisterNative(NativeRegisterRequest data,HttpContext http,NookDbContext db,IConfiguration config,CancellationToken ct) {
  if(!NativePushSender.Configured(config)) return Results.Problem("Android push is not configured.",statusCode:503);
  if(!ValidNativeToken(data.Token)||data.Preferences is null||data.Preferences.ReminderHour is <0 or >23) return Results.BadRequest(new {message="Invalid device token or preferences."});
  var endpoint=NativePushSender.Prefix+data.Token;
  if(await db.PushSubscriptions.AnyAsync(x=>x.Endpoint==endpoint,ct)) return Results.Conflict(new {message="Device is already registered. Disable and re-enable Android push to obtain a new token."});
  var p=data.Preferences;
  var s=new PushSubscription {Id=Guid.NewGuid(),CreatedAtUtc=DateTime.UtcNow,Endpoint=endpoint,P256dh="",Auth="",AccessToken=Convert.ToHexString(RandomNumberGenerator.GetBytes(32)),MealsEnabled=p.MealsEnabled,ChoresEnabled=p.ChoresEnabled,EventsEnabled=p.EventsEnabled,PantryEnabled=p.PantryEnabled,HouseholdEnabled=p.HouseholdEnabled??true,ReminderHour=p.ReminderHour};
  Claim(s,http);
  db.PushSubscriptions.Add(s);
  await db.SaveChangesAsync(ct);
  return Results.Ok(new {s.Id,token=s.AccessToken,preferences=View(s)});
 }
 private static async Task<IResult> RotateNative(Guid id,NativeTokenRequest data,HttpRequest req,NookDbContext db,CancellationToken ct) {
  var s=await db.PushSubscriptions.FindAsync([id],ct);
  if(s is null||!NativePushSender.IsNative(s)||!Authorized(req,s)) return Results.NotFound();
  if(!ValidNativeToken(data.Token)) return Results.BadRequest(new {message="Invalid device token."});
  var endpoint=NativePushSender.Prefix+data.Token;
  if(await db.PushSubscriptions.AnyAsync(x=>x.Id!=id&&x.Endpoint==endpoint,ct)) return Results.Conflict(new {message="Device token already registered."});
  s.Endpoint=endpoint;await db.SaveChangesAsync(ct);return Results.NoContent();
 }
 private static async Task<IResult> Read(Guid id,HttpRequest req,NookDbContext db,CancellationToken ct) {
  var s=await db.PushSubscriptions.FindAsync([id],ct);
  if(s is null || !Authorized(req,s)) return Results.NotFound();
  // Devices registered before the household existed are linked the first time they look.
  var before=s.SessionId;Claim(s,req.HttpContext);
  if(s.SessionId!=before) await db.SaveChangesAsync(ct);
  return Results.Ok(View(s));
 }
 private static async Task<IResult> Save(Guid id,Prefs p,HttpRequest req,NookDbContext db,CancellationToken ct) {
  var s=await db.PushSubscriptions.FindAsync([id],ct);
  if(s is null || !Authorized(req,s)) return Results.NotFound();
  if(p.ReminderHour<0 || p.ReminderHour>23) return Results.BadRequest(new { message="Choose an hour from 0 to 23." });
  s.MealsEnabled=p.MealsEnabled;s.ChoresEnabled=p.ChoresEnabled;s.EventsEnabled=p.EventsEnabled;s.PantryEnabled=p.PantryEnabled;s.ReminderHour=p.ReminderHour;
  // Installed phone apps do not send this yet; leave their choice untouched.
  s.HouseholdEnabled=p.HouseholdEnabled??s.HouseholdEnabled;
  await db.SaveChangesAsync(ct);
  return Results.Ok(View(s));
 }
 private static async Task<IResult> Delete(Guid id,HttpRequest req,NookDbContext db,CancellationToken ct) {
  var s=await db.PushSubscriptions.FindAsync([id],ct);
  if(s is null || !Authorized(req,s)) return Results.NotFound();
  db.PushSubscriptions.Remove(s);await db.SaveChangesAsync(ct);return Results.NoContent();
 }
 private static async Task<IResult> Test(Guid id,HttpRequest req,NookDbContext db,WebPushSender sender,NativePushSender native,CancellationToken ct) {
  var s=await db.PushSubscriptions.FindAsync([id],ct);
  if(s is null || !Authorized(req,s))return Results.NotFound();
  try { if(NativePushSender.IsNative(s)) await native.SendAsync(s,"Nook notifications are ready","You can receive reminders on this device.","/us",Guid.NewGuid().ToString(),ct); else await sender.SendAsync(s,"Nook notifications are ready","You can receive reminders on this device.","/us",ct);return Results.NoContent(); }
  catch(FirebaseAdmin.Messaging.FirebaseMessagingException ex) when(ex.MessagingErrorCode==FirebaseAdmin.Messaging.MessagingErrorCode.Unregistered) { db.PushSubscriptions.Remove(s);await db.SaveChangesAsync(ct);return Results.Problem("Subscription expired; enable again.",statusCode:410); }
  catch(WebPush.WebPushException ex) when(ex.StatusCode is System.Net.HttpStatusCode.Gone or System.Net.HttpStatusCode.NotFound) {
   db.PushSubscriptions.Remove(s);await db.SaveChangesAsync(ct);
   return Results.Problem("Subscription expired; enable again.",statusCode:410);
  }
  catch(Exception) { return Results.Problem("Push test failed.",statusCode:502); }
 }
}
