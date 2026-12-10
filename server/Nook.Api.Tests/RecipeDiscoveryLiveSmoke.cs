using System.Net;
using Microsoft.Extensions.Caching.Memory;
using Nook.Api.Services;

namespace Nook.Api.Tests;

// Opt-in network check. Normal unit tests do not depend on third-party uptime.
public class RecipeDiscoveryLiveSmoke
{
    private sealed class Factory : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(new HttpClientHandler
        {
            AllowAutoRedirect = false,
            AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate
        }) { Timeout = TimeSpan.FromSeconds(15) };
    }

    [Theory]
    [InlineData("open-corpus")]
    [InlineData("forkue")]
    [InlineData("publishers")]
    public async Task DownloadsAndParsesDocumentedSource(string provider)
    {
        if (Environment.GetEnvironmentVariable("NOOK_RECIPE_LIVE_SMOKE") != "1") return;
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var download = new RecipeSourceDownload(new Factory());
        IOnlineRecipeProvider source = provider switch
        {
            "open-corpus" => new OpenCorpusRecipeProvider(download, cache),
            "forkue" => new ForkueRecipeProvider(download, cache),
            _ => new PublisherFeedRecipeProvider(download, cache)
        };
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(25));
        var recipes = await source.GetAsync(deadline.Token);
        Assert.NotEmpty(recipes);
        Console.WriteLine($"{provider}: {recipes.Count} valid entries");
    }
}
