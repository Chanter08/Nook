using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.Models;
using Nook.Api.Services;

namespace Nook.Api.Tests;

public class HouseholdMembersTests
{
    private static readonly DateTime Now = new(2026, 12, 23, 12, 0, 0, DateTimeKind.Utc);
    private const string Password = "correct horse";

    private sealed class Home : IAsyncDisposable
    {
        private readonly SqliteConnection _connection = new("Data Source=:memory:");
        private readonly HouseholdState _state = new();
        private DbContextOptions<NookDbContext> _options = null!;

        public static async Task<Home> CreateAsync()
        {
            var home = new Home();
            await home._connection.OpenAsync();
            home._options = new DbContextOptionsBuilder<NookDbContext>().UseSqlite(home._connection).Options;
            await using var db = new NookDbContext(home._options);
            await db.Database.EnsureCreatedAsync();
            return home;
        }

        // A fresh context per call, as each request gets.
        public async Task<T> Run<T>(Func<HouseholdMembers, NookDbContext, Task<T>> work)
        {
            await using var db = new NookDbContext(_options);
            return await work(new HouseholdMembers(db, _state), db);
        }

        public async Task<NewSession> OwnerAsync() =>
            (await Run((m, _) => m.CreateHouseholdAsync("Home", "Alex", "Alex", Password, "Test", Now))).Value!;
        public Task<CurrentMember?> Find(string token, DateTime? at = null) => Run((m, _) => m.FindAsync(token, at ?? Now));
        public Task<string> InviteAsync(Guid? reset = null) =>
            Run(async (m, db) => (await m.CreateInviteAsync(db.Households.First().Id, reset, Now)).Code);
        public Task<MemberResult<NewSession>> Join(string code, string username, DateTime? at = null) =>
            Run((m, _) => m.RedeemAsync(code, "Sam", username, Password, "Test", at ?? Now));
        public ValueTask DisposeAsync() => _connection.DisposeAsync();
    }

    [Fact]
    public async Task TheFirstPersonBecomesOwnerAndNobodyElseCanSetUp()
    {
        await using var home = await Home.CreateAsync();
        Assert.False(await home.Run((m, _) => m.ExistsAsync()));
        var owner = await home.OwnerAsync();
        Assert.True(await home.Run((m, _) => m.ExistsAsync()));
        var member = await home.Find(owner.Token);
        Assert.True(member!.IsOwner);
        Assert.Equal("alex", member.Username);
        var second = await home.Run((m, _) => m.CreateHouseholdAsync("Other", "Eve", "eve", Password, "Test", Now));
        Assert.Null(second.Value);
        Assert.Equal(409, second.Status);
    }

    [Fact]
    public async Task SignInNeedsTheRightPasswordAndNothingReadableIsStored()
    {
        await using var home = await Home.CreateAsync();
        var owner = await home.OwnerAsync();
        Assert.NotNull(await home.Run((m, _) => m.SignInAsync(" ALEX ", Password, "Test", Now)));
        Assert.Null(await home.Run((m, _) => m.SignInAsync("alex", "Correct horse", "Test", Now)));
        Assert.Null(await home.Run((m, _) => m.SignInAsync("nobody", Password, "Test", Now)));
        Assert.Null(await home.Run((m, _) => m.SignInAsync("alex", "", "Test", Now)));
        var stored = await home.Run((_, db) => Task.FromResult((db.AppUsers.First().PasswordHash, db.UserSessions.First().TokenHash)));
        Assert.False(stored.PasswordHash.Contains(Password));
        Assert.False(stored.TokenHash == owner.Token);
        foreach (var bad in new[] { null, "", owner.Token + "0", stored.TokenHash }) Assert.Null(await home.Find(bad!));
    }

    [Fact]
    public async Task SessionsRenewWithUseAndExpireWithout()
    {
        await using var home = await Home.CreateAsync();
        var owner = await home.OwnerAsync();
        Assert.False((await home.Find(owner.Token, Now.AddHours(2)))!.Renewed);
        Assert.True((await home.Find(owner.Token, Now.AddDays(100)))!.Renewed);
        Assert.NotNull(await home.Find(owner.Token, Now.AddDays(250)));
        Assert.Null(await home.Find(owner.Token, Now.AddDays(250) + HouseholdMembers.SessionLifetime));
    }

    [Fact]
    public async Task AnInviteWorksOnceUntilItExpires()
    {
        await using var home = await Home.CreateAsync();
        await home.OwnerAsync();
        var code = await home.InviteAsync();
        Assert.Equal(404, (await home.Join(code, "sam", Now + HouseholdMembers.InviteLifetime)).Status);
        Assert.Equal(409, (await home.Join(code, "Alex")).Status);
        // Mistakes do not use up the code, and it can be typed without dashes or capitals.
        var joined = await home.Join(code.Replace("-", " ").ToLowerInvariant(), "sam");
        Assert.False((await home.Find(joined.Value!.Token))!.IsOwner);
        Assert.Equal(404, (await home.Join(code, "second")).Status);
        Assert.Equal(404, (await home.Join("", "second")).Status);
    }

    [Fact]
    public async Task AResetCodeKeepsTheAccountButSignsItOutEverywhere()
    {
        await using var home = await Home.CreateAsync();
        var owner = await home.OwnerAsync();
        var first = await home.InviteAsync(owner.UserId);
        var code = await home.InviteAsync(owner.UserId);
        Assert.Equal(404, (await home.Run((m, _) => m.RedeemAsync(first, null, null, "new password", "Test", Now))).Status);
        var reset = await home.Run((m, _) => m.RedeemAsync(code, null, null, "new password", "Test", Now));
        Assert.Equal(owner.UserId, reset.Value!.UserId);
        Assert.Null(await home.Find(owner.Token));
        Assert.True((await home.Find(reset.Value.Token))!.IsOwner);
        Assert.Null(await home.Run((m, _) => m.SignInAsync("alex", Password, "Test", Now)));
    }

    [Fact]
    public async Task ChangingAPasswordKeepsOnlyThisDevice()
    {
        await using var home = await Home.CreateAsync();
        var here = await home.OwnerAsync();
        var other = (await home.Run((m, _) => m.SignInAsync("alex", Password, "Test", Now)))!;
        var code = await home.InviteAsync(here.UserId);
        var session = (await home.Find(here.Token))!.SessionId;
        await home.Run(async (m, _) => { await m.SetPasswordAsync(here.UserId, "new password", session); return 0; });
        Assert.NotNull(await home.Find(here.Token));
        Assert.Null(await home.Find(other.Token));
        Assert.Equal(404, (await home.Run((m, _) => m.RedeemAsync(code, null, null, "third password", "Test", Now))).Status);
    }

    [Fact]
    public async Task AHouseholdAlwaysKeepsAnOwner()
    {
        await using var home = await Home.CreateAsync();
        var owner = await home.OwnerAsync();
        var sam = (await home.Join(await home.InviteAsync(), "sam")).Value!;
        var id = (await home.Find(owner.Token))!.HouseholdId;
        Assert.Equal(409, (await home.Run((m, _) => m.RemoveAsync(id, owner.UserId))).Status);
        Assert.Equal(409, (await home.Run((m, _) => m.SetRoleAsync(id, owner.UserId, "Member"))).Status);
        Assert.Equal(400, (await home.Run((m, _) => m.SetRoleAsync(id, sam.UserId, "Admin"))).Status);
        Assert.NotNull((await home.Run((m, _) => m.SetRoleAsync(id, sam.UserId, "Owner"))).Value);
        Assert.NotNull((await home.Run((m, _) => m.RemoveAsync(id, owner.UserId))).Value);
        Assert.Null(await home.Find(owner.Token));
        Assert.True((await home.Find(sam.Token))!.IsOwner);
        Assert.Null(await home.Run((m, _) => m.SignInAsync("alex", Password, "Test", Now)));
    }

    [Theory]
    [InlineData("al", false)]
    [InlineData("Alex.B-2_", true)]
    [InlineData("alex b", false)]
    [InlineData("älex", false)]
    public void UsernamesStaySimple(string name, bool valid) => Assert.Equal(valid, HouseholdMembers.ValidateUsername(name) is null);

    [Theory]
    [InlineData("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile Safari/604.1", "Safari on iPhone")]
    [InlineData("Mozilla/5.0 (Windows NT 10.0) Chrome/131.0 Safari/537.36 Edg/131.0", "Edge on Windows")]
    [InlineData("Mozilla/5.0 (Linux; Android 15) Chrome/131.0 Mobile Safari/537.36", "Chrome on Android")]
    [InlineData(null, "Unknown device")]
    public void DevicesGetAReadableName(string? agent, string expected) => Assert.Equal(expected, HouseholdMembers.DescribeDevice(agent));
}
