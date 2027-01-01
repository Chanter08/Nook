using System.Text.Json;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Nook.Api.Data;
using Nook.Api.Models;
using Nook.Api.Services;

namespace Nook.Api.Tests;

public class FitnessLogTests
{
    private static readonly DateTime Now = new(2027, 1, 4, 12, 0, 0, DateTimeKind.Utc);
    private static readonly DateOnly Day = new(2027, 1, 4);
    private static readonly Guid Alex = Guid.NewGuid(), Sam = Guid.NewGuid();

    private static Dictionary<string, JsonElement> Set(string json) => JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(json)!;
    private static bool DayAllows(string json) => FitnessRules.Apply("{}", Set(json), profile: false) is not null;
    private static bool ProfileAllows(string json) => FitnessRules.Apply("{}", Set(json), profile: true) is not null;

    private sealed class Store : IAsyncDisposable
    {
        private readonly SqliteConnection _connection = new("Data Source=:memory:");
        private DbContextOptions<NookDbContext> _options = null!;

        public static async Task<Store> CreateAsync()
        {
            var store = new Store();
            await store._connection.OpenAsync();
            store._options = new DbContextOptionsBuilder<NookDbContext>().UseSqlite(store._connection).Options;
            await using var db = store.Open();
            await db.Database.EnsureCreatedAsync();
            db.AppUsers.AddRange(new AppUser { Id = Alex, Username = "alex" }, new AppUser { Id = Sam, Username = "sam" });
            await db.SaveChangesAsync();
            return store;
        }

        public NookDbContext Open() => new(_options);
        public async Task<T> Run<T>(Func<FitnessLog, Task<T>> work) { await using var db = Open(); return await work(new FitnessLog(db)); }
        public ValueTask DisposeAsync() => _connection.DisposeAsync();
    }

    [Fact]
    public async Task EachPersonSeesOnlyTheirOwnLog()
    {
        await using var store = await Store.CreateAsync();
        await store.Run(x => x.ChangeProfileAsync(Alex, Set("""{"height":180}"""), Now));
        await store.Run(x => x.ChangeDayAsync(Alex, Day, Set("""{"w":90.5}"""), Now));
        await store.Run(x => x.ChangeDayAsync(Sam, Day, Set("""{"steps":5000}"""), Now));
        var alex = await store.Run(x => x.GetAsync(Alex));
        var sam = await store.Run(x => x.GetAsync(Sam));
        Assert.Equal("""{"w":90.5}""", Assert.Single(alex.Days).Value.ToJsonString());
        Assert.Equal("""{"steps":5000}""", Assert.Single(sam.Days).Value.ToJsonString());
        Assert.Null(sam.Profile);
    }

    [Fact]
    public async Task ChangesFromTwoDevicesAreCombined()
    {
        await using var store = await Store.CreateAsync();
        await store.Run(x => x.ChangeDayAsync(Alex, Day, Set("""{"w":90,"s.ex.bench.kg":20}"""), Now));
        await store.Run(x => x.ChangeDayAsync(Alex, Day, Set("""{"s.ex.bench.r":10,"foods.a1":{"n":"Eggs","k":230,"p":19}}"""), Now));
        var saved = await store.Run(x => x.ChangeDayAsync(Alex, Day, Set("""{"w":null,"foods.gone":null}"""), Now));
        Assert.Equal("""{"s":{"ex":{"bench":{"kg":20,"r":10}}},"foods":{"a1":{"n":"Eggs","k":230,"p":19}}}""", saved!.ToJsonString());
    }

    [Fact]
    public async Task AChangeSavedAtTheSameMomentIsNotLost()
    {
        await using var store = await Store.CreateAsync();
        await store.Run(x => x.ChangeDayAsync(Alex, Day, Set("""{"w":90}"""), Now));
        await using var db = store.Open();
        var interrupted = false;
        // The other device saves after this one has read the day and before it writes.
        db.SavingChanges += (_, _) =>
        {
            if (interrupted) return;
            interrupted = true;
            store.Run(x => x.ChangeDayAsync(Alex, Day, Set("""{"steps":8000}"""), Now)).GetAwaiter().GetResult();
        };
        var saved = await new FitnessLog(db).ChangeDayAsync(Alex, Day, Set("""{"waist":95}"""), Now);
        Assert.Equal("""{"w":90,"steps":8000,"waist":95}""", saved!.ToJsonString());
    }

    [Fact]
    public async Task AnInvalidChangeSavesNothing()
    {
        await using var store = await Store.CreateAsync();
        Assert.Null(await store.Run(x => x.ChangeDayAsync(Alex, Day, Set("""{"w":90,"steps":-1}"""), Now)));
        Assert.Empty((await store.Run(x => x.GetAsync(Alex))).Days);
    }

    [Fact]
    public async Task RemovingALoginRemovesItsLog()
    {
        await using var store = await Store.CreateAsync();
        await store.Run(x => x.ChangeProfileAsync(Alex, Set("""{"height":180}"""), Now));
        await store.Run(x => x.ChangeDayAsync(Alex, Day, Set("""{"w":90}"""), Now));
        await using (var db = store.Open()) { db.AppUsers.Remove(db.AppUsers.Single(x => x.Id == Alex)); await db.SaveChangesAsync(); }
        await using var after = store.Open();
        Assert.Empty(after.FitnessDays);
        Assert.Empty(after.FitnessProfiles);
    }

    [Fact]
    public async Task ALogIsPrivateUntilItsOwnerSharesItAndOnlyForThatPerson()
    {
        await using var store = await Store.CreateAsync();
        var eve = Guid.NewGuid();
        await using (var db = store.Open())
        {
            db.Households.AddRange(new Household { Id = 1, Name = "Home" }, new Household { Id = 2, Name = "Other" });
            db.AppUsers.Add(new AppUser { Id = eve, Username = "eve", DisplayName = "Eve" });
            db.HouseholdMembers.AddRange(new HouseholdMember { Id = Guid.NewGuid(), HouseholdId = 1, UserId = Alex },
                new HouseholdMember { Id = Guid.NewGuid(), HouseholdId = 1, UserId = Sam, Role = HouseholdMember.Owner }, new HouseholdMember { Id = Guid.NewGuid(), HouseholdId = 2, UserId = eve });
            await db.SaveChangesAsync();
        }
        static CurrentMember Me(Guid id, int home, string role) => new(id, Guid.NewGuid(), home, "", "", role, false);
        CurrentMember alex = Me(Alex, 1, HouseholdMember.Member), sam = Me(Sam, 1, HouseholdMember.Owner), stranger = Me(eve, 2, HouseholdMember.Owner);
        await store.Run(x => x.ChangeDayAsync(Alex, Day, Set("""{"w":90,"pain.calf-l":{"v":3}}"""), Now));

        // Owning the household does not open anyone's log.
        Assert.Null(await store.Run(x => x.GetSharedAsync(sam, Alex)));
        Assert.False(await store.Run(x => x.ShareAsync(alex, eve, true, Now)));
        Assert.False(await store.Run(x => x.ShareAsync(alex, Alex, true, Now)));
        Assert.True(await store.Run(x => x.ShareAsync(alex, Sam, true, Now)));
        Assert.True(await store.Run(x => x.ShareAsync(alex, Sam, true, Now)));
        // Pain notes stay with their owner.
        Assert.Equal("""{"w":90}""", Assert.Single((await store.Run(x => x.GetSharedAsync(sam, Alex)))!.Days).Value.ToJsonString());
        Assert.Contains("calf-l", (await store.Run(x => x.GetAsync(Alex))).Days.Single().Value.ToJsonString());
        // Sharing goes one way.
        Assert.Null(await store.Run(x => x.GetSharedAsync(alex, Sam)));
        Assert.Null(await store.Run(x => x.GetSharedAsync(stranger, Alex)));
        var seen = Assert.Single(await store.Run(x => x.PeopleAsync(sam)));
        Assert.True(seen is { SharesWithMe: true, CanSeeMine: false });

        Assert.True(await store.Run(x => x.ShareAsync(alex, Sam, false, Now)));
        Assert.Null(await store.Run(x => x.GetSharedAsync(sam, Alex)));
    }

    [Fact]
    public async Task SomeoneWhoCanSeeALogCanStillLeaveTheHousehold()
    {
        await using var store = await Store.CreateAsync();
        await using var db = store.Open();
        db.Households.Add(new Household { Id = 1, Name = "Home" });
        db.HouseholdMembers.Add(new HouseholdMember { Id = Guid.NewGuid(), HouseholdId = 1, UserId = Sam });
        db.FitnessShares.Add(new FitnessShare { OwnerId = Alex, ViewerId = Sam, CreatedAtUtc = Now });
        await db.SaveChangesAsync();
        Assert.NotNull((await new HouseholdMembers(db, new HouseholdState()).RemoveAsync(1, Sam)).Value);
        Assert.Empty(db.FitnessShares);
    }

    [Theory]
    [InlineData("""{"w":39}""")]
    [InlineData("""{"w":"90"}""")]
    [InlineData("""{"steps":1.5}""")]
    [InlineData("""{"s.t":"D"}""")]
    [InlineData("""{"s.knee":"fine"}""")]
    [InlineData("""{"s":{"t":"A"}}""")]
    [InlineData("""{"s.ex.bad id.kg":5}""")]
    [InlineData("""{"h.pro":"yes"}""")]
    [InlineData("""{"foods.a":{"n":"","k":1,"p":1}}""")]
    [InlineData("""{"foods.a":{"n":"Rice","k":1,"p":1,"x":1}}""")]
    [InlineData("""{"foods.a":[]}""")]
    [InlineData("""{"height":180}""")]
    [InlineData("""{"pain.calf-l":{"v":11}}""")]
    [InlineData("""{"pain.calf-l":{"v":2.5}}""")]
    [InlineData("""{"pain.calf-l":{"t":"ache"}}""")]
    [InlineData("""{"pain.calf-l":{"v":3,"t":"odd"}}""")]
    [InlineData("""{"pain.calf-l":{"v":3,"w":["bad id"]}}""")]
    [InlineData("""{"pain.calf-l":{"v":3,"w":[1]}}""")]
    [InlineData("""{"pain.calf-l":{"v":3,"n":" "}}""")]
    [InlineData("""{"pain.calf-l":{"v":3,"x":201}}""")]
    [InlineData("""{"pain.calf-l":{"v":3,"extra":1}}""")]
    [InlineData("""{"pain.calf-l":4}""")]
    [InlineData("""{"pain.calf l":{"v":3}}""")]
    [InlineData("{}")]
    public void UnknownFieldsAndImpossibleValuesAreRefused(string json) => Assert.False(DayAllows(json));

    [Fact]
    public void PainIsSavedPerAreaAndCanBeMarkedAsGone()
    {
        Assert.True(DayAllows("""{"pain.calf-l":{"v":3,"t":"ache","o":"training","w":["clot"],"c":false,"n":"After hills","x":82,"y":350,"b":true},"pain.neck":{"v":0}}"""));
        Assert.True(DayAllows("""{"pain.neck":null}"""));
        Assert.False(DayAllows("""{"pain.neck":{"v":3,"n":"NOTE"}}""".Replace("NOTE", new string('x', 301))));
    }

    [Fact]
    public void ProfileFieldsAreChecked()
    {
        Assert.True(ProfileAllows("""{"height":180,"start":95,"goal":85,"act":1.4,"pace":0.22,"steps":7000,"startDate":"2027-01-04","knee":true,"bench":30,"habits":[{"id":"pro","n":"Protein","off":true}],"foods":[{"n":"Eggs","k":230,"p":19}]}"""));
        foreach (var bad in new[] { """{"height":null}""", """{"startDate":"4 Jan"}""", """{"sex":"x"}""", """{"habits":[{"id":"a b","n":"x"}]}""",
            """{"habits":[1]}""", """{"foods":[{"n":"Eggs"}]}""", """{"w":90}""" }) Assert.False(ProfileAllows(bad), bad);
    }

    [Fact]
    public void ADayIsLimitedInSizeAndDate()
    {
        var big = "{}";
        var food = JsonSerializer.Serialize(new { n = new string('x', 120), k = 1, p = 1 });
        for (var i = 0; i < 400 && big is not null; i++) big = FitnessRules.Apply(big, Set($$"""{"foods.f{{i}}":{{food}}}"""), profile: false);
        Assert.Null(big);
        Assert.True(FitnessRules.ValidDate(Day.AddDays(1), Day));
        Assert.False(FitnessRules.ValidDate(Day.AddDays(2), Day));
        Assert.False(FitnessRules.ValidDate(default, Day));
    }

    private static Workout Gym(string start, decimal kg = 60) =>
        new(start, 50, "Push", [new("Bench Press (Barbell)", [new("warmup", 20, 10, null, null, null), new(null, kg, 8, null, null, 8.5m)])]);

    [Fact]
    public async Task ImportingTheSameWorkoutsAgainReplacesThem()
    {
        await using var store = await Store.CreateAsync();
        Assert.True(await store.Run(x => x.ImportAsync(Alex, [Gym("2026-10-05T18:30"), Gym("2026-10-07T18:30")], Now)));
        Assert.True(await store.Run(x => x.ImportAsync(Alex, [Gym("2026-10-07T18:30", 65), Gym("2026-10-09T18:30")], Now)));
        var saved = await store.Run(x => x.WorkoutsAsync(Alex));
        Assert.Equal(["2026-10-05T18:30", "2026-10-07T18:30", "2026-10-09T18:30"], saved.Select(x => (string)x["start"]!));
        Assert.Equal(65, (decimal)saved[1]["exercises"]![0]!["sets"]![1]!["kg"]!);
    }

    [Fact]
    public async Task ImportedWorkoutsBelongToOnePersonAndGoWithTheirLogin()
    {
        await using var store = await Store.CreateAsync();
        await store.Run(x => x.ImportAsync(Alex, [Gym("2026-10-05T18:30")], Now));
        await store.Run(x => x.ImportAsync(Sam, [Gym("2026-10-05T18:30")], Now));
        await store.Run(async x => { await x.RemoveWorkoutsAsync(Alex); return true; });
        Assert.Empty(await store.Run(x => x.WorkoutsAsync(Alex)));
        Assert.Single(await store.Run(x => x.WorkoutsAsync(Sam)));
        await using var db = store.Open();
        db.AppUsers.Remove(await db.AppUsers.SingleAsync(x => x.Id == Sam));
        await db.SaveChangesAsync();
        Assert.Empty(db.FitnessWorkouts);
    }

    [Fact]
    public async Task OneImpossibleWorkoutStopsTheWholeImport()
    {
        await using var store = await Store.CreateAsync();
        foreach (var bad in new[] { Gym("yesterday"), Gym("2031-01-01T10:00"), Gym("2026-10-06T18:30", -5), Gym("2026-10-06T18:30") with { Exercises = [] },
            Gym("2026-10-06T18:30") with { Exercises = [new("", [new(null, 1, 1, null, null, null)])] }, null! })
            Assert.False(await store.Run(x => x.ImportAsync(Alex, [Gym("2026-10-05T18:30"), bad], Now)));
        Assert.Empty(await store.Run(x => x.WorkoutsAsync(Alex)));
    }
}
