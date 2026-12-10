using System.Text.Json;
using Nook.Api.Services;

namespace Nook.Api.Tests;

public class RecipeDiscoveryProviderTests
{
    [Fact]
    public void OpenCorpusJoinsMetadataWithEnglishAndRetainsCredit()
    {
        const string metadata = """
        {"id":"wb:1","source_lang":"en","servings":2,"category":"dinner","time_min":{"prep":10,"cook":20},"ingredients":[{"qty":300,"unit":"g"}],"provenance":{"source":"en-wikibooks","url":"https://en.wikibooks.org/wiki/Cookbook:Example","history_url":"https://en.wikibooks.org/wiki/Cookbook:Example?action=history","attribution":"Wikibooks contributors","license":"CC-BY-SA-4.0","changes":"structured"}}
        """;
        const string english = """
        {"id":"wb:1","name":"Chicken example","ingredients":[{"name":"Chicken"}],"steps":["Cook thoroughly."],"machine_translated":true}
        """;
        var item=Assert.Single(OpenCorpusRecipeProvider.Parse(metadata,english));
        Assert.Equal("open-corpus:wb:1",item.ExternalId);
        Assert.True(item.CanImport);
        Assert.Equal(300m,Assert.Single(item.Recipe.Ingredients).Quantity);
        Assert.Contains("Wikibooks contributors",item.Attribution);
        Assert.Contains("Machine-translated",item.Attribution);
        Assert.Null(item.Recipe.ImageUrl);
        Assert.Empty(OpenCorpusRecipeProvider.Parse(metadata.Replace("CC-BY-SA-4.0","Unknown"),english));
    }

    [Fact]
    public void ForkueCardsNeverImportRestrictedMethodsOrImages()
    {
        using var doc=JsonDocument.Parse("""
        {"recipes":[{"id":"chicken","name":"Chicken","url":"https://forkue.com/recipe/chicken/","license":"CC-BY-4.0","servings":2,"course":"Dinner","minutes":{"prep":5,"cook":15},"ingredients":["300 g chicken","1 1/2 tbsp olive oil","salt to taste"],"nutrition":{"perServing":true,"calories":300},"image":{"url":"https://forkue.com/image.webp"},"steps":["not licensed"]}]}
        """);
        var item=Assert.Single(ForkueRecipeProvider.Parse(doc.RootElement));
        Assert.False(item.CanImport);
        Assert.Empty(item.Recipe.Steps);
        Assert.Null(item.Recipe.ImageUrl);
        Assert.Equal(300m,item.Recipe.Ingredients[0].Quantity);
        Assert.Equal(1.5m,item.Recipe.Ingredients[1].Quantity);
        Assert.Null(item.Recipe.Ingredients[2].Quantity);
    }

    [Fact]
    public void PublisherFeedOnlyReturnsTitlesAndSameHostHttpsLinks()
    {
        const string xml="""
        <rss><channel><item><title>Chicken dinner</title><link>https://www.budgetbytes.com/chicken/</link><description>Do not copy this</description></item><item><title>Invalid</title><link>https://other.example/</link></item><item><title>Invalid</title><link>javascript:alert(1)</link></item></channel></rss>
        """;
        var result=Assert.Single(PublisherFeedRecipeProvider.Parse(xml,"Budget Bytes","www.budgetbytes.com"));
        Assert.False(result.CanImport);
        Assert.False(result.HasIngredientData);
        Assert.Empty(result.Recipe.Steps);
        Assert.Empty(result.Recipe.Ingredients);
        Assert.Null(result.Recipe.Description);
    }
}
