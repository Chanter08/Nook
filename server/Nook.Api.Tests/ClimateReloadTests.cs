using Nook.Api.Services;

namespace Nook.Api.Tests;
public class ClimateReloadTests
{
    [Fact]
    public void LookupAllowsApprovedClimateOnly()
    {
        Assert.Equal("{{ config_entry_id('climate.living_room_ac') or '' }}",
            HomeAssistantClient.BuildReloadLookup("climate.living_room_ac", true));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildReloadLookup("climate.living_room_ac", false));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildReloadLookup("switch.other", true));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildReloadLookup("climate.x' }}", true));
    }
    [Fact]
    public void ReloadTargetsSingleResolvedEntry()
    {
        var data = HomeAssistantClient.BuildReloadRequest(" 0123456789abcdef0123456789abcdef ");
        Assert.Single(data);
        Assert.Equal("0123456789abcdef0123456789abcdef", data["entry_id"]);
        foreach (var invalid in new[] {"", "None", "null", "entry/id", "not a config entry"})
            Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildReloadRequest(invalid));
    }
}
