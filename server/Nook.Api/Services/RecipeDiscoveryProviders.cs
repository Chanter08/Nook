using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Xml;
using System.Xml.Linq;
using Microsoft.Extensions.Caching.Memory;
using Nook.Api.DTOs;

namespace Nook.Api.Services;

public interface IOnlineRecipeProvider
{
    string Id { get; }
    Task<IReadOnlyList<WebRecipe>> GetAsync(CancellationToken ct);
}
public sealed record RecipeDiscoveryResult(IReadOnlyList<WebRecipe> Recipes, string[] UnavailableSources);

public sealed class RecipeDiscoveryCatalog(IEnumerable<IOnlineRecipeProvider> providers, IConfiguration config,
    ILogger<RecipeDiscoveryCatalog> logger)
{
    public static readonly string[] SourceIds = ["all", "open-corpus", "forkue", "publishers", "unitools"];
    public async Task<RecipeDiscoveryResult> GetAsync(string source, CancellationToken ct)
    {
        var enabled = providers.Where(p => (source == "all" || p.Id == source) &&
            config.GetValue<bool?>($"RecipeDiscovery:Providers:{p.Id}:Enabled") != false).ToArray();
        if (enabled.Length == 0) throw new WebRecipeUnavailableException();
        var parts = await Task.WhenAll(enabled.Select(async p =>
        {
            try { return (p.Id, Recipes: await p.GetAsync(ct), Failed: false); }
            catch (Exception ex) when (!ct.IsCancellationRequested)
            {
                logger.LogWarning("Recipe source {Provider} unavailable ({Type})", p.Id, ex.GetType().Name);
                return (p.Id, Recipes: (IReadOnlyList<WebRecipe>)Array.Empty<WebRecipe>(), Failed: true);
            }
        }));
        if (parts.All(p => p.Failed)) throw new WebRecipeUnavailableException();
        return new(parts.SelectMany(p => p.Recipes).ToArray(), parts.Where(p => p.Failed).Select(p => p.Id).ToArray());
    }
}

public sealed class UniToolsRecipeProvider(WebRecipeCatalog catalog) : IOnlineRecipeProvider
{
    public string Id => "unitools";
    public async Task<IReadOnlyList<WebRecipe>> GetAsync(CancellationToken ct) =>
        (await catalog.GetAsync(ct)).Select(r => r with { ExternalId = "unitools:" + r.ExternalId }).ToArray();
}

// Fixed, public HTTPS sources only. No user-supplied server-side URLs, no redirects,
// no pantry or search terms sent to third parties.
public sealed class RecipeSourceDownload(IHttpClientFactory clients)
{
    public async Task<string> GetAsync(string url, int maxBytes, CancellationToken ct)
    {
        using var client = clients.CreateClient("web-recipes");
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ct);
        deadline.CancelAfter(TimeSpan.FromSeconds(15));
        using var response = await client.GetAsync(url, HttpCompletionOption.ResponseHeadersRead, deadline.Token);
        response.EnsureSuccessStatusCode();
        if (response.Content.Headers.ContentLength > maxBytes) throw new InvalidDataException("Source is too large.");
        await using var stream = await response.Content.ReadAsStreamAsync(deadline.Token);
        using var output = new MemoryStream();
        var chunk = new byte[16384];
        int read;
        while ((read = await stream.ReadAsync(chunk.AsMemory(), deadline.Token)) > 0)
        {
            if (output.Length + read > maxBytes) throw new InvalidDataException("Source is too large.");
            output.Write(chunk, 0, read);
        }
        return Encoding.UTF8.GetString(output.ToArray());
    }
}
public abstract class CachedRecipeProvider(IMemoryCache cache) : IOnlineRecipeProvider
{
    private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, SemaphoreSlim> Gates = new();
    public abstract string Id { get; }
    protected virtual TimeSpan Lifetime => TimeSpan.FromHours(12);
    protected abstract Task<IReadOnlyList<WebRecipe>> LoadAsync(CancellationToken ct);
    public async Task<IReadOnlyList<WebRecipe>> GetAsync(CancellationToken ct)
    {
        var key = "nook-recipe-provider-v1:" + Id;
        if (cache.TryGetValue<IReadOnlyList<WebRecipe>>(key, out var value) && value is not null) return value;
        var gate = Gates.GetOrAdd(Id, _ => new(1,1));
        await gate.WaitAsync(ct);
        try
        {
            if (cache.TryGetValue<IReadOnlyList<WebRecipe>>(key, out value) && value is not null) return value;
            if (cache.TryGetValue(key + ":unavailable", out _)) throw new WebRecipeUnavailableException();
            value = await LoadAsync(ct);
            if (value.Count == 0) throw new InvalidDataException("No valid entries.");
            cache.Set(key, value, Lifetime);
            cache.Set(key + ":last-good", value, TimeSpan.FromDays(7));
            return value;
        }
        catch (Exception) when (!ct.IsCancellationRequested && cache.TryGetValue<IReadOnlyList<WebRecipe>>(key + ":last-good", out value) && value is not null)
        {
            cache.Set(key, value, TimeSpan.FromMinutes(10));
            return value!;
        }
        catch (Exception) when (!ct.IsCancellationRequested)
        {
            cache.Set(key + ":unavailable", true, TimeSpan.FromMinutes(5));
            throw;
        }
        finally { gate.Release(); }
    }
}

public static class RecipeSourceFields
{
    public static JsonElement Field(JsonElement e, string key) => e.ValueKind == JsonValueKind.Object && e.TryGetProperty(key, out var v) ? v : default;
    public static string? Text(JsonElement e, string key) => Field(e,key) is { ValueKind: JsonValueKind.String } v ? v.GetString()?.Trim() : null;
    public static decimal? Number(JsonElement e, string key) => Field(e,key) is { ValueKind: JsonValueKind.Number } v && v.TryGetDecimal(out var n) ? n : null;
    public static int? Int(JsonElement e, string key) => Field(e,key) is { ValueKind: JsonValueKind.Number } v && v.TryGetInt32(out var n) && n >= 0 ? n : null;
    public static JsonElement[] Array(JsonElement e, string key) => Field(e,key) is { ValueKind: JsonValueKind.Array } v ? v.EnumerateArray().ToArray() : [];
    public static bool Https(string? value, string? host = null) => Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
        uri.Scheme == "https" && string.IsNullOrEmpty(uri.UserInfo) && (host is null || uri.Host.Equals(host, StringComparison.OrdinalIgnoreCase));
    public static List<string> MealTypes(string? category) => category?.ToLowerInvariant() switch
    {
        "breakfast" or "brunch" => ["Breakfast"],
        "lunch" => ["Lunch"],
        "dinner" or "main" or "main_course" or "main course" or "soup" or "salad" or "stew" => ["Lunch","Dinner"],
        "dessert" or "snack" or "starter" or "appetizer" => ["Snack"],
        _ => []
    };
    public static string? Unit(string? value) => value switch
    {
        "pcs" or "piece" or "pieces" => "each",
        "clove" => "cloves",
        "to_taste" or "toTaste" => null,
        _ => value?.Length <= 50 ? value : null
    };
}

public sealed class OpenCorpusRecipeProvider(RecipeSourceDownload download, IMemoryCache cache) : CachedRecipeProvider(cache)
{
    public override string Id => "open-corpus";
    private const string Base = "https://raw.githubusercontent.com/Rippy1911/open-recipe-corpus/main/";
    protected override async Task<IReadOnlyList<WebRecipe>> LoadAsync(CancellationToken ct)
    {
        var data = await Task.WhenAll(download.GetAsync(Base+"manifest.json", 65536, ct),
            download.GetAsync(Base+"data/recipes.jsonl", 16*1024*1024, ct),
            download.GetAsync(Base+"data/text/en.jsonl", 16*1024*1024, ct));
        using var manifest = JsonDocument.Parse(data[0]);
        if (RecipeSourceFields.Text(RecipeSourceFields.Field(manifest.RootElement,"data_license"),"id") != "CC-BY-SA-4.0")
            throw new InvalidDataException("Unexpected corpus licence.");
        return Parse(data[1],data[2]);
    }
    private static IEnumerable<JsonElement> Lines(string jsonl)
    {
        using var reader = new StringReader(jsonl);
        while (reader.ReadLine() is { } line)
        {
            if (string.IsNullOrWhiteSpace(line)) continue;
            JsonDocument doc;
            try { doc = JsonDocument.Parse(line); }
            catch (JsonException) { continue; }
            using (doc) { yield return doc.RootElement.Clone(); }
        }
    }
    public static IReadOnlyList<WebRecipe> Parse(string metadata, string english)
    {
        var texts = Lines(english).Where(t => RecipeSourceFields.Text(t,"id") is not null)
            .GroupBy(t=>RecipeSourceFields.Text(t,"id")!).ToDictionary(g=>g.Key,g=>g.First());
        var result = new List<WebRecipe>();
        var seen = new HashSet<string>();
        foreach (var row in Lines(metadata).Take(10000))
        {
            var id = RecipeSourceFields.Text(row,"id");
            if (id is null || id.Length > 150 || !texts.TryGetValue(id,out var text) || !seen.Add(id)) continue;
            var provenance = RecipeSourceFields.Field(row,"provenance");
            var url = RecipeSourceFields.Text(provenance,"url");
            var credit = RecipeSourceFields.Text(provenance,"attribution");
            var licence = RecipeSourceFields.Text(provenance,"license");
            var source = RecipeSourceFields.Text(provenance,"source");
            // Only documented cookbook origins, not AI-authored entries.
            if (!RecipeSourceFields.Https(url) || !Uri.TryCreate(url,UriKind.Absolute,out var original) ||
                !(original.Host.EndsWith(".wikibooks.org",StringComparison.OrdinalIgnoreCase) || original.Host.EndsWith(".wikisource.org",StringComparison.OrdinalIgnoreCase)) || string.IsNullOrWhiteSpace(credit) || licence != "CC-BY-SA-4.0" ||
                source is null || !(source.Contains("wikibooks",StringComparison.OrdinalIgnoreCase) || source.Contains("wikisource",StringComparison.OrdinalIgnoreCase) ||
                source.EndsWith("-wb",StringComparison.OrdinalIgnoreCase))) continue;
            var name = RecipeSourceFields.Text(text,"name");
            var servings = RecipeSourceFields.Int(row,"servings");
            var amounts = RecipeSourceFields.Array(row,"ingredients");
            var names = RecipeSourceFields.Array(text,"ingredients");
            var steps = RecipeSourceFields.Array(text,"steps");
            if (string.IsNullOrWhiteSpace(name) || name.Length > 150 || servings is not (>0 and <=100) ||
                amounts.Length != names.Length || names.Length is 0 or >100 || steps.Length is 0 or >100) continue;
            var ingredients = new List<CreateRecipeIngredientRequest>();
            for (int i=0;i<names.Length;i++)
            {
                var ingredient = RecipeSourceFields.Text(names[i],"name");
                var qty = RecipeSourceFields.Number(amounts[i],"qty");
                if (string.IsNullOrWhiteSpace(ingredient) || ingredient.Length >150 || qty is <0 or >9999999) break;
                var unit = RecipeSourceFields.Unit(RecipeSourceFields.Text(amounts[i],"unit"));
                ingredients.Add(new() { Name=ingredient, Quantity=qty is null?null:decimal.Round(qty.Value,2), Unit=unit,
                    Notes=RecipeSourceFields.Text(names[i],"note") });
            }
            var method = steps.Select(s=>s.ValueKind==JsonValueKind.String?s.GetString()?.Trim():null).ToArray();
            if (ingredients.Count != names.Length || method.Any(string.IsNullOrWhiteSpace)) continue;
            var times = RecipeSourceFields.Field(row,"time_min");
            var attribution = credit + " · Open Recipe Corpus · " + (RecipeSourceFields.Text(provenance,"history_url") ?? url) +
                " · " + (RecipeSourceFields.Text(provenance,"changes") ?? "Structured and adapted.");
            if (RecipeSourceFields.Field(text,"machine_translated").ValueKind==JsonValueKind.True) attribution += " · Machine-translated English.";
            var recipe = new CreateRecipeRequest { Name=name, Servings=servings, Description=RecipeSourceFields.Text(text,"summary"),
                PrepTimeMinutes=RecipeSourceFields.Int(times,"prep"), CookTimeMinutes=RecipeSourceFields.Int(times,"cook"),
                MealTypes=RecipeSourceFields.MealTypes(RecipeSourceFields.Text(row,"category")), Ingredients=ingredients,
                Steps=method.Select(s=>new CreateRecipeStepRequest{Instruction=s!}).ToList() };
            result.Add(new("open-corpus:"+id,"Open Recipe Corpus",url!,"CC BY-SA 4.0",WebRecipeCatalog.LicenseUrl,recipe,
                Attribution:attribution));
        }
        return result;
    }
}

public sealed partial class ForkueRecipeProvider(RecipeSourceDownload download, IMemoryCache cache) : CachedRecipeProvider(cache)
{
    public override string Id => "forkue";
    protected override async Task<IReadOnlyList<WebRecipe>> LoadAsync(CancellationToken ct)
    {
        using var doc = JsonDocument.Parse(await download.GetAsync("https://forkue.com/open/v1/forkue-recipe-cards.json", 32*1024*1024,ct));
        return Parse(doc.RootElement);
    }
    // Parse unambiguous leading quantities only. Never convert US cups to grams or
    // invent weights. Unknown amounts are retained for manual verification.
    [GeneratedRegex(@"^(?<qty>\d+(?:\.\d+)?(?:\s+\d+/\d+)?|\d+/\d+)\s+(?:(?<unit>kg|g|ml|l|cups?|tablespoons?|teaspoons?|tbsp|tsp|oz|lbs?|cloves?)\s+)?(?<name>.+)$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex IngredientPattern();
    public static CreateRecipeIngredientRequest ParseIngredient(string line)
    {
        var original = line.Trim();
        var match = IngredientPattern().Match(original);
        if (!match.Success) return new() { Name=original.Length<=150?original:original[..150], Notes=original };
        decimal qty=0;
        foreach (var piece in match.Groups["qty"].Value.Split(' ',StringSplitOptions.RemoveEmptyEntries))
        {
            var pair=piece.Split('/');
            if (!decimal.TryParse(pair[0],NumberStyles.Number,CultureInfo.InvariantCulture,out var n)) return new(){Name=original,Notes=original};
            if (pair.Length==2)
            {
                if (!decimal.TryParse(pair[1],NumberStyles.Number,CultureInfo.InvariantCulture,out var d)||d<=0) return new(){Name=original,Notes=original};
                n/=d;
            }
            qty+=n;
        }
        var name=match.Groups["name"].Value.Trim();
        var unit=match.Groups["unit"].Value.ToLowerInvariant() switch
        { "cup" or "cups"=>"cup", "tablespoon" or "tablespoons"=>"tbsp", "teaspoon" or "teaspoons"=>"tsp",
            "clove" or "cloves"=>"cloves", "lb" or "lbs"=>"lb", ""=>null, var u=>u };
        // A bare number may refer to a count, package or size: don't claim exact stock.
        return new(){Name=name,Quantity=unit is null?null:decimal.Round(qty,2),Unit=unit,Notes=original};
    }
    public static IReadOnlyList<WebRecipe> Parse(JsonElement root)
    {
        var result = new List<WebRecipe>();
        var seen = new HashSet<string>();
        foreach (var row in RecipeSourceFields.Array(root,"recipes").Take(10000))
        {
            var id=RecipeSourceFields.Text(row,"id"); var name=RecipeSourceFields.Text(row,"name");
            var url=RecipeSourceFields.Text(row,"url"); var servings=RecipeSourceFields.Int(row,"servings");
            if (RecipeSourceFields.Text(row,"license")!="CC-BY-4.0" || id is null || id.Length>150 || !seen.Add(id) ||
                string.IsNullOrWhiteSpace(name)||name.Length>150||!RecipeSourceFields.Https(url,"forkue.com")||servings is not (>0 and <=100)) continue;
            var lines=RecipeSourceFields.Array(row,"ingredients");
            if (lines.Length is 0 or >100 || lines.Any(x=>x.ValueKind!=JsonValueKind.String || string.IsNullOrWhiteSpace(x.GetString()) || x.GetString()!.Length>150)) continue;
            var minutes=RecipeSourceFields.Field(row,"minutes"); var nutrition=RecipeSourceFields.Field(row,"nutrition");
            var perServing=RecipeSourceFields.Field(nutrition,"perServing").ValueKind==JsonValueKind.True;
            var kcal=RecipeSourceFields.Number(nutrition,"calories");
            var recipe=new CreateRecipeRequest {Name=name,Servings=servings,
                PrepTimeMinutes=RecipeSourceFields.Int(minutes,"prep"),CookTimeMinutes=RecipeSourceFields.Int(minutes,"cook"),
                Calories=perServing&&kcal is >=0 and <=10000?(int?)decimal.Round(kcal.Value):null,
                ProteinGrams=perServing?RecipeSourceFields.Number(nutrition,"protein_g"):null,
                CarbohydrateGrams=perServing?RecipeSourceFields.Number(nutrition,"carbs_g"):null,
                FatGrams=perServing?RecipeSourceFields.Number(nutrition,"fat_g"):null,
                MealTypes=RecipeSourceFields.MealTypes(RecipeSourceFields.Text(row,"course")),
                Ingredients=lines.Select(x=>ParseIngredient(x.GetString()!)).ToList(),Steps=[]};
            result.Add(new("forkue:"+id,"Forkue",url!,"CC BY 4.0","https://creativecommons.org/licenses/by/4.0/",recipe,
                CanImport:false,Attribution:"Recipe by Forkue. Ingredient card only; method on the original website."));
        }
        return result;
    }
}

public sealed class PublisherFeedRecipeProvider(RecipeSourceDownload download, IMemoryCache cache) : CachedRecipeProvider(cache)
{
    public override string Id => "publishers";
    protected override TimeSpan Lifetime => TimeSpan.FromHours(3);
    protected override async Task<IReadOnlyList<WebRecipe>> LoadAsync(CancellationToken ct)
    {
        var feeds = new[] { (Name:"RecipeTin Eats", Host:"www.recipetineats.com"), (Name:"Budget Bytes",Host:"www.budgetbytes.com") };
        var parts = await Task.WhenAll(feeds.Select(async feed =>
        {
            try { return Parse(await download.GetAsync("https://"+feed.Host+"/feed/",2*1024*1024,ct),feed.Name,feed.Host); }
            catch (Exception) when (!ct.IsCancellationRequested) { return Array.Empty<WebRecipe>(); }
        }));
        return parts.SelectMany(p=>p).ToArray();
    }
    public static WebRecipe[] Parse(string xml,string name,string host)
    {
        using var reader=XmlReader.Create(new StringReader(xml),new XmlReaderSettings{DtdProcessing=DtdProcessing.Prohibit,XmlResolver=null,MaxCharactersInDocument=2*1024*1024});
        var doc=XDocument.Load(reader);
        return doc.Descendants("item").Take(100).Select(item=>(Title:((string?)item.Element("title"))?.Trim(),Url:((string?)item.Element("link"))?.Trim()))
            .Where(item=>!string.IsNullOrWhiteSpace(item.Title)&&item.Title!.Length<=150&&RecipeSourceFields.Https(item.Url,host))
            .Select(item=>new WebRecipe("publisher:"+Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(item.Url!)))[..24],
                name,item.Url!,"Publisher link","",new CreateRecipeRequest{Name=item.Title!,Ingredients=[],Steps=[],MealTypes=[]},
                CanImport:false,Attribution:"Recent publisher post — open original website.",HasIngredientData:false)).ToArray();
    }
}
