using Nook.Api.Services;

namespace Nook.Api.Tests;

public class TelevisionRemoteTests
{
    private static SmartTelevision Tv => new("media_player.living_room_tv", "TV", "on", true, true, "HDMI 1", ["HDMI 1", "YouTube"], 0.3m, false, true, true);

    [Fact]
    public void RemoteButtonsAreAllowlistedAndTargetOnlyApprovedTelevision()
    {
        var (domain, service, data) = HomeAssistantClient.BuildTelevisionCommand(Tv, new("button", "UP"));
        Assert.Equal("webostv", domain);
        Assert.Equal("button", service);
        Assert.Equal("UP", data["button"]);
        Assert.Equal(Tv.EntityId, data["entity_id"]);
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildTelevisionCommand(Tv, new("button", "invalid")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildTelevisionCommand(Tv, new("command", "arbitrary")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildTelevisionCommand(Tv with { Approved = false }, new("button", "UP")));
        Assert.False(HomeAssistantClient.IsTelevisionId("media_player.foo/../switch"));
    }

    [Fact]
    public void SourcesAndVolumeRespectAdvertisedCapabilities()
    {
        Assert.Equal("YouTube", HomeAssistantClient.BuildTelevisionCommand(Tv, new("source", "YouTube")).Data["source"]);
        Assert.Equal(0.4m, HomeAssistantClient.BuildTelevisionCommand(Tv, new("volume", Volume: 0.4m)).Data["volume_level"]);
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildTelevisionCommand(Tv, new("source", "unlisted")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildTelevisionCommand(Tv, new("volume", Volume: 1.1m)));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildTelevisionCommand(Tv with { SupportsVolume = false }, new("volume", Volume: 0.4m)));
    }

    [Fact]
    public void AndroidNavigationUsesOnlyTheBoundRemoteAndMappedKeys()
    {
        var tv = Tv with { AndroidRemote = new("remote.mi_box", "on", true) };
        var (domain, service, data) = HomeAssistantClient.BuildAndroidCommand(tv, new("android_button", "ENTER"));
        Assert.Equal("remote", domain);
        Assert.Equal("send_command", service);
        Assert.Equal("remote.mi_box", data["entity_id"]);
        Assert.Equal("DPAD_CENTER", data["command"]);
        Assert.Equal("MEDIA_PLAY", HomeAssistantClient.BuildAndroidCommand(tv, new("android_button", "PLAY")).Data["command"]);
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildAndroidCommand(tv, new("android_button", "text:arbitrary")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildAndroidCommand(tv, new("android_button", "VOLUMEUP")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildAndroidCommand(Tv, new("android_button", "ENTER")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildAndroidCommand(tv with { Approved = false }, new("android_button", "ENTER")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildAndroidCommand(tv with { AndroidRemote = new("remote.mi_box", "unavailable", false) }, new("android_button", "POWER")));
        var off = tv with { AndroidRemote = new("remote.mi_box", "off", true) };
        Assert.Equal("POWER", HomeAssistantClient.BuildAndroidCommand(off, new("android_button", "POWER")).Data["command"]);
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildAndroidCommand(off, new("android_button", "HOME")));
        Assert.Equal("webostv", HomeAssistantClient.BuildTelevisionCommand(tv, new("button", "VOLUMEUP")).Domain);
        Assert.False(HomeAssistantClient.IsAndroidRemoteId("remote.foo/../switch"));
    }

    [Fact]
    public void AutomaticBindingRequiresOneApprovedLgAndOneApprovedAndroidDevice()
    {
        var registry = new TelevisionRegistry(["media_player.lg_tv"], [new("remote.xiaomi_tv_box", ["media_player.xiaomi_tv_box"])], ["media_player.xiaomi_tv_box"]);
        var allowed = new HashSet<string> { "media_player.lg_tv", "media_player.xiaomi_tv_box" };
        Assert.Equal(("media_player.lg_tv", "remote.xiaomi_tv_box"), HomeAssistantClient.ResolveAutomaticAndroidBinding(registry, allowed)!.Value);
        Assert.Null(HomeAssistantClient.ResolveAutomaticAndroidBinding(registry, ["media_player.lg_tv"]));
        Assert.Null(HomeAssistantClient.ResolveAutomaticAndroidBinding(registry, ["media_player.xiaomi_tv_box"]));
        Assert.Equal("remote.xiaomi_tv_box", HomeAssistantClient.ResolveAutomaticAndroidBinding(registry, ["media_player.lg_tv", "remote.xiaomi_tv_box"])!.Value.Remote);
        var ambiguous = registry with { AndroidRemotes = [..registry.AndroidRemotes, new("remote.other", ["media_player.other"])] };
        allowed.Add("media_player.other");
        Assert.Null(HomeAssistantClient.ResolveAutomaticAndroidBinding(ambiguous, allowed));
        Assert.Null(HomeAssistantClient.ResolveAutomaticAndroidBinding(registry with { WebOsPlayers = ["media_player.lg_tv", "media_player.other"] }, allowed));
    }

    [Fact]
    public void OnlyWakeRequestAllowedWhenTvUnavailable()
    {
        var off = Tv with { State = "unavailable", Available = false };
        Assert.Equal("turn_on", HomeAssistantClient.BuildTelevisionCommand(off, new("turn_on")).Service);
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildTelevisionCommand(off, new("button", "HOME")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildTelevisionCommand(off with { Approved = false }, new("turn_on")));
    }
}
