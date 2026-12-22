using Microsoft.Extensions.Configuration;
using Nook.Api.Services;

namespace Nook.Api.Tests;

public class HouseholdLoginTests
{
    private static HouseholdLogin Create(string? password) => new(new ConfigurationBuilder()
        .AddInMemoryCollection(new Dictionary<string, string?> { ["Auth:Password"] = password }).Build());
    private static readonly DateTimeOffset Now = new(2026, 12, 22, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void NoPasswordLeavesNookOpen()
    {
        Assert.False(Create(null).Required);
        Assert.False(Create("  ").Required);
        Assert.False(Create(null).PasswordMatches(""));
        Assert.False(Create(null).IsValid("1.x", Now));
    }

    [Fact]
    public void SessionsExpireAndEndWhenThePasswordChanges()
    {
        var login = Create("correct horse");
        Assert.True(login.PasswordMatches("correct horse"));
        Assert.False(login.PasswordMatches("Correct horse"));

        var token = login.Issue(Now);
        Assert.True(login.IsValid(token, Now));
        // Another instance after a deployment accepts it; a changed password does not.
        Assert.True(Create("correct horse").IsValid(token, Now));
        Assert.False(Create("new password").IsValid(token, Now));
        Assert.False(login.IsValid(token, Now + HouseholdLogin.Lifetime));

        var later = (Now + TimeSpan.FromDays(999)).ToUnixTimeSeconds();
        Assert.False(login.IsValid(later + "." + token.Split('.')[1], Now));
        foreach (var bad in new[] { null, "", ".", "abc", token + "0", "-1." + token.Split('.')[1] })
            Assert.False(login.IsValid(bad, Now));
    }

    [Theory]
    [InlineData("/api/recipes", true)]
    [InlineData("/API/Household/expenses", true)]
    [InlineData("/api/smart-home/devices", true)]
    [InlineData("/api/push/subscriptions", true)]
    [InlineData("/api/push/subscriptions/", true)]
    [InlineData("/api/push/subscriptions/3f2504e0-4f89-11d3-9a0c-0305e82c3301", false)]
    [InlineData("/api/push/native/android", false)]
    [InlineData("/api/auth/login", false)]
    [InlineData("/health", false)]
    [InlineData("/meals", false)]
    public void HouseholdDataNeedsASession(string path, bool expected) =>
        Assert.Equal(expected, HouseholdLogin.NeedsSession(path));

    [Fact]
    public void NewPhonesNeedAMemberButRegisteredOnesKeepWorking()
    {
        Assert.True(HouseholdLogin.NeedsMember("POST", "/api/push/native/android"));
        Assert.False(HouseholdLogin.NeedsMember("PUT", "/api/push/native/android/3f2504e0-4f89-11d3-9a0c-0305e82c3301/token"));
        Assert.True(HouseholdLogin.NeedsMember("GET", "/api/members"));
        Assert.False(HouseholdLogin.NeedsMember("POST", "/api/auth/join"));
    }
}
