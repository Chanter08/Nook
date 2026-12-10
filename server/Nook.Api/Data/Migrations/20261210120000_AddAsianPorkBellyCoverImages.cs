using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Nook.Api.Data;

#nullable disable

namespace Nook.Api.Data.Migrations;

[DbContext(typeof(NookDbContext))]
[Migration("20261210120000_AddAsianPorkBellyCoverImages")]
public partial class AddAsianPorkBellyCoverImages : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            UPDATE [Recipe]
            SET [ImageUrl] = N'https://capeherb.co.za/assets/images/recipe_banner_mobile/Korean%20Sticky%20Pork%20Belly%20Bites_S1_758x1010.png'
            WHERE LOWER([Name]) = LOWER(N'Korean Gochujang Pork Belly Bites')
              AND ([ImageUrl] IS NULL OR LTRIM(RTRIM([ImageUrl])) = N'');

            UPDATE [Recipe]
            SET [ImageUrl] = N'https://art.whisk.com/image/upload/fl_progressive%2Ch_600%2Cw_800%2Cc_fill/v1636969586/recipe/58ab934245a2550db2e7a48ee5d35bef.jpg'
            WHERE LOWER([Name]) = LOWER(N'Chinese Char Siu Pork Belly Bites')
              AND ([ImageUrl] IS NULL OR LTRIM(RTRIM([ImageUrl])) = N'');

            UPDATE [Recipe]
            SET [ImageUrl] = N'https://beerenberg.com.au/cdn/shop/articles/Sticky_MisoMaple_Bites_1080px.jpg?v=1685335060'
            WHERE LOWER([Name]) = LOWER(N'Japanese Miso-Maple Pork Belly Bites')
              AND ([ImageUrl] IS NULL OR LTRIM(RTRIM([ImageUrl])) = N'');

            UPDATE [Recipe]
            SET [ImageUrl] = N'https://www.coles.com.au/content/dam/coles/inspire-create/auto-images/sticky-pork-belly-bites_976x549.jpg'
            WHERE LOWER([Name]) = LOWER(N'Thai Sweet Chilli and Lime Pork Belly Bites')
              AND ([ImageUrl] IS NULL OR LTRIM(RTRIM([ImageUrl])) = N'');
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Preserve user-selected cover images.
    }
}
