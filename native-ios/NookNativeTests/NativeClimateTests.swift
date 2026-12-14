import XCTest
@testable import NookNative

final class NativeClimateTests: XCTestCase {
    func testTemperatureSnapsToAdvertisedBounds() {
        XCTAssertEqual(NativeClimateMath.snap(23.26,min:16,max:32,step:0.5),23.5)
        XCTAssertEqual(NativeClimateMath.snap(99,min:16,max:32,step:1),32)
        XCTAssertEqual(NativeClimateMath.snap(30,min:16,max:30,step:3),28)
    }
    func testManualFanPreservesExactModesAndDoesNotInventZero() {
        let stops = NativeClimateMath.fanStops(["silent","low","medium","high","full","auto"])
        XCTAssertEqual(stops.map(\.percent),[40,60,80,100])
        XCTAssertEqual(NativeClimateMath.nearest(stops,74)?.mode,"high")
        XCTAssertTrue(NativeClimateMath.fanStops(["low","high","auto"]).isEmpty)
        XCTAssertEqual(NativeClimateMath.fanStops(["35%","100"]).map(\.mode),["35%","100"])
    }
    func testDryModeRespectsCapabilities() {
        let json = """
        {"entityId":"climate.bedroom","name":"Bedroom","state":"dry","approved":true,"available":true,"currentTemperature":25,"targetTemperature":23,"minTemperature":16,"maxTemperature":30,"temperatureStep":0.5,"temperatureUnit":"°C","hvacModes":["off","dry","cool"],"fanMode":"auto","fanModes":["auto"],"hvacAction":"drying","supportsTemperature":true}
        """
        let data = Data(json.utf8)
        XCTAssertTrue(try JSONDecoder().decode(NativeClimate.self,from:data).canAdjustTemperature)
        XCTAssertFalse(try JSONDecoder().decode(NativeClimate.self,from:Data(json.replacingOccurrences(of:"\"supportsTemperature\":true",with:"\"supportsTemperature\":false").utf8)).canAdjustTemperature)
    }
}
