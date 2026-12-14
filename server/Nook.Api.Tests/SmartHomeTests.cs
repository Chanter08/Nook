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
    public void FixedAirflowOnlyAllowsAdvertisedOptionsOnApprovedPoweredDevice()
    {
        var position = new AirflowPosition("select.bedroom_vertical_airflow", "pos_1", ["pos_1", "pos_2", "pos_3"], true);
        var data = HomeAssistantClient.BuildAirflowCommand(Device, position, "pos_3");
        Assert.Equal(position.EntityId, data["entity_id"]);
        Assert.Equal("pos_3", data["option"]);
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildAirflowCommand(Device, position, "pos_9"));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildAirflowCommand(Device with { Approved = false }, position, "pos_3"));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildAirflowCommand(Device with { State = "off" }, position, "pos_3"));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildAirflowCommand(Device, position with { Available = false }, "pos_3"));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildAirflowCommand(Device, position with { EntityId = "switch.bedroom" }, "pos_3"));
        Assert.False(HomeAssistantClient.IsAirflowSelectId("select.foo/../switch"));
    }

    [Theory]
    [InlineData("swing_mode", "vertical", "set_swing_mode")]
    [InlineData("swing_horizontal_mode", "on", "set_swing_horizontal_mode")]
    public void SwingCommandsUseOnlyAdvertisedModes(string action, string mode, string serviceName)
    {
        var device = Device with { SwingMode = "off", SwingModes = ["off", "vertical", "both"], SwingHorizontalMode = "off", SwingHorizontalModes = ["off", "on"] };
        var command = new ClimateCommand(action, mode, null);
        var (service, data) = HomeAssistantClient.BuildCommand(device, command);
        Assert.Equal(serviceName, service);
        Assert.Equal(mode, data[action]);
        Assert.Equal(device.EntityId, data["entity_id"]);
        Assert.False(HomeAssistantClient.MatchesCommand(device, command));
        Assert.True(HomeAssistantClient.MatchesCommand(action == "swing_mode" ? device with { SwingMode = mode } : device with { SwingHorizontalMode = mode }, command));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(device with { State = "off" }, command));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(device with { Approved = false }, command));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(device with { Available = false }, command));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(Device, command));
        Assert.Throws<SmartHomeException>(() => HomeAssistantClient.BuildCommand(device, command with { Mode = "invalid" }));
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
