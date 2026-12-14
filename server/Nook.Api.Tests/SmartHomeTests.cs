using Nook.Api.Services;

namespace Nook.Api.Tests;

public class SmartHomeTests
{
    private static SmartClimate Device => new("climate.bedroom", "Bedroom", "cool", true, true,
        25, 23, 16, 30, 0.5m, "°C", ["off", "cool", "heat"], "auto", ["auto", "low"], "cooling", true);

    [Fact]
    public void CommandsOnlyTargetApprovedEntityAndKnownService()
    {
        var (service, data) = HomeAssistantClient.BuildCommand(Device, new("hvac_mode", "off", null));
        Assert.Equal("set_hvac_mode", service);
        Assert.Equal("climate.bedroom", data["entity_id"]);
        Assert.Equal("off", data["hvac_mode"]);
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(Device with { Approved = false }, new("hvac_mode", "off", null)));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(Device with { Available = false }, new("hvac_mode", "off", null)));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(Device, new("turn_on", null, null)));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(Device, new("hvac_mode", "invalid", null)));
    }

    [Fact]
    public void StaleStateDoesNotConfirmACommand()
    {
        Assert.False(HomeAssistantClient.MatchesCommand(Device, new("fan_mode", "low", null)));
        Assert.True(HomeAssistantClient.MatchesCommand(Device with { FanMode = "low" }, new("fan_mode", "low", null)));
        Assert.False(HomeAssistantClient.MatchesCommand(Device, new("temperature", null, 24)));
        Assert.True(HomeAssistantClient.MatchesCommand(Device with { TargetTemperature = 24 }, new("temperature", null, 24)));
        Assert.False(HomeAssistantClient.MatchesCommand(Device with { Available = false }, new("temperature", null, 23)));
        Assert.True(HomeAssistantClient.MatchesCommand(Device, new("hvac_mode", "cool", null)));
    }

    [Fact]
    public void DryModeAllowsTemperatureWhenDeviceSupportsIt()
    {
        var dry = Device with { State = "dry" };
        var (service, data) = HomeAssistantClient.BuildCommand(dry, new("temperature", null, 24));
        Assert.Equal("set_temperature", service);
        Assert.Equal(24m, data["temperature"]);
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(dry with { SupportsTemperature = false }, new("temperature", null, 24)));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(dry, new("temperature", null, 31)));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(dry with { State = "fan_only" }, new("temperature", null, 24)));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(dry with { State = "heat_cool" }, new("temperature", null, 24)));
    }

    [Fact]
    public void TemperatureAndFanRespectDeviceCapabilities()
    {
        var (service, data) = HomeAssistantClient.BuildCommand(Device, new("temperature", null, 23.5m));
        Assert.Equal("set_temperature", service);
        Assert.Equal(23.5m, data["temperature"]);
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(Device, new("temperature", null, 31)));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(Device, new("temperature", null, 23.2m)));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(Device with { State = "off" }, new("temperature", null, 23)));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(Device, new("fan_mode", "high", null)));
        Assert.False(HomeAssistantClient.IsClimateId("light.bedroom"));
        Assert.False(HomeAssistantClient.IsClimateId("climate.foo/../switch"));
    }
}
