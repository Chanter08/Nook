using Nook.Api.Services;

namespace Nook.Api.Tests;

public class SyncBoxTests
{
    private static SmartSyncBox Box => new("select.sync_box_hdmi_source", "Sync Box", true, true, "HDMI 1", ["HDMI 1","HDMI 2"], "light.sync_box", "on", true);

    [Fact]
    public void SourceUsesOnlyAdvertisedChoices()
    {
        var (domain, service, data) = HomeAssistantClient.BuildSyncBoxCommand(Box, new("source","HDMI 2"));
        Assert.Equal("select", domain);
        Assert.Equal("select_option", service);
        Assert.Equal(Box.EntityId, data["entity_id"]);
        Assert.Equal("HDMI 2", data["option"]);
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildSyncBoxCommand(Box, new("source","HDMI 9")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildSyncBoxCommand(Box with { SourceAvailable = false }, new("source","HDMI 2")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildSyncBoxCommand(Box with { Approved = false }, new("source","HDMI 2")));
    }

    [Fact]
    public void PowerUsesOnlyConfiguredLightOrSwitch()
    {
        var (domain, service, data) = HomeAssistantClient.BuildSyncBoxCommand(Box, new("turn_off"));
        Assert.Equal("light", domain);
        Assert.Equal("turn_off", service);
        Assert.Equal("light.sync_box", data["entity_id"]);
        Assert.Equal("switch", HomeAssistantClient.BuildSyncBoxCommand(Box with { PowerEntityId = "switch.sync_box" }, new("turn_on")).Domain);
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildSyncBoxCommand(Box with { PowerEntityId = null }, new("turn_on")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildSyncBoxCommand(Box with { PowerEntityId = "lock.front_door" }, new("turn_on")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildSyncBoxCommand(Box with { PowerAvailable = false }, new("turn_on")));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildSyncBoxCommand(Box, new("toggle")));
        Assert.False(HomeAssistantClient.IsSyncBoxPowerId("light.foo/../switch"));
    }
}
