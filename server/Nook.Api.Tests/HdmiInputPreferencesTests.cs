using Nook.Api.Services;

namespace Nook.Api.Tests;
public class HdmiInputPreferencesTests
{
    [Fact]
    public void NamesAndIconsDoNotAlterOriginalSource()
    {
        var result = HdmiInputPreferences.Validate(["HDMI 1", "HDMI 2"], [new("HDMI 1", " PS5 ", "gamepad"), new("HDMI 2", "", "cable")]);
        var item = Assert.Single(result);
        Assert.Equal("HDMI 1", item.Source);
        Assert.Equal("PS5", item.Label);
        Assert.Equal("gamepad", item.Icon);
    }
    [Fact]
    public void NintendoSwitchIconIsSupported()
    {
        var item = Assert.Single(HdmiInputPreferences.Validate(["HDMI 3"], [new("HDMI 3", "Nintendo Switch", "nintendo-switch")]));
        Assert.Equal("HDMI 3", item.Source);
        Assert.Equal("nintendo-switch", item.Icon);
    }
    [Fact]
    public void InvalidPreferencesAreRejected()
    {
        string[] sources = ["HDMI 1"];
        Assert.Throws<SmartHomeException>(() => HdmiInputPreferences.Validate(sources, [new("HDMI 2", "PS5", "gamepad")]));
        Assert.Throws<SmartHomeException>(() => HdmiInputPreferences.Validate(sources, [new("HDMI 1", "PS5", "arbitrary")]));
        Assert.Throws<SmartHomeException>(() => HdmiInputPreferences.Validate(sources, [new("HDMI 1", new string('a',41), "tv")]));
        Assert.Throws<SmartHomeException>(() => HdmiInputPreferences.Validate(sources, [new("HDMI 1", "One", "tv"), new("HDMI 1", "Two", "tv")]));
    }
}
