using Microsoft.EntityFrameworkCore;
using Nook.Api.Models;

namespace Nook.Api.Data;

public class NookDbContext : DbContext
{
    public NookDbContext(DbContextOptions<NookDbContext> options)
        : base(options)
    {
    }

    public DbSet<PushSubscription> PushSubscriptions => Set<PushSubscription>();
    public DbSet<PushDelivery> PushDeliveries => Set<PushDelivery>();
    public DbSet<Recipe> Recipes => Set<Recipe>();
    public DbSet<RecipeType> RecipeTypes => Set<RecipeType>();
    public DbSet<RecipeRecipeType> RecipeRecipeTypes => Set<RecipeRecipeType>();
    public DbSet<Cuisine> Cuisines => Set<Cuisine>();
    public DbSet<RecipeCuisine> RecipeCuisines => Set<RecipeCuisine>();
    public DbSet<Ingredient> Ingredients => Set<Ingredient>();
    public DbSet<RecipeIngredient> RecipeIngredients => Set<RecipeIngredient>();
    public DbSet<RecipeStep> RecipeSteps => Set<RecipeStep>();
    public DbSet<ShoppingList> ShoppingLists => Set<ShoppingList>();
    public DbSet<ShoppingListItem> ShoppingListItems => Set<ShoppingListItem>();
    public DbSet<ShoppingCatalogItem> ShoppingCatalogItems => Set<ShoppingCatalogItem>();
    public DbSet<MealPlanEntry> MealPlanEntries => Set<MealPlanEntry>();
    public DbSet<Chore> Chores => Set<Chore>();
    public DbSet<PantryItem> PantryItems => Set<PantryItem>();
    public DbSet<CookedRecipe> CookedRecipes => Set<CookedRecipe>();
    public DbSet<CookedIngredientUsage> CookedIngredientUsages => Set<CookedIngredientUsage>();

    public DbSet<MaintenanceTask> MaintenanceTasks => Set<MaintenanceTask>();
    public DbSet<MaintenanceLog> MaintenanceLogs => Set<MaintenanceLog>();
    public DbSet<RecurringExpense> RecurringExpenses => Set<RecurringExpense>();
    public DbSet<ReceiptImportRecord> ReceiptImports => Set<ReceiptImportRecord>();
    public DbSet<HouseholdExpense> HouseholdExpenses => Set<HouseholdExpense>();
    public DbSet<UtilityReading> UtilityReadings => Set<UtilityReading>();

    public DbSet<Household> Households => Set<Household>();
    public DbSet<AppUser> AppUsers => Set<AppUser>();
    public DbSet<HouseholdMember> HouseholdMembers => Set<HouseholdMember>();
    public DbSet<UserSession> UserSessions => Set<UserSession>();
    public DbSet<HouseholdInvite> HouseholdInvites => Set<HouseholdInvite>();

    public DbSet<FitnessProfile> FitnessProfiles => Set<FitnessProfile>();
    public DbSet<FitnessDay> FitnessDays => Set<FitnessDay>();
    public DbSet<FitnessWorkout> FitnessWorkouts => Set<FitnessWorkout>();
    public DbSet<FitnessShare> FitnessShares => Set<FitnessShare>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Household>(entity =>
        {
            entity.ToTable("Household");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Name).HasMaxLength(60).IsRequired();
        });
        modelBuilder.Entity<AppUser>(entity =>
        {
            entity.ToTable("AppUser");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Username).HasMaxLength(30).IsRequired();
            entity.Property(x => x.DisplayName).HasMaxLength(60).IsRequired();
            entity.Property(x => x.PasswordHash).HasMaxLength(200).IsRequired();
            entity.HasIndex(x => x.Username).IsUnique();
        });
        modelBuilder.Entity<HouseholdMember>(entity =>
        {
            entity.ToTable("HouseholdMember");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Role).HasMaxLength(10).IsRequired();
            entity.HasIndex(x => new { x.HouseholdId, x.UserId }).IsUnique();
            entity.HasIndex(x => x.UserId);
            entity.HasOne<Household>().WithMany().HasForeignKey(x => x.HouseholdId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<AppUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<UserSession>(entity =>
        {
            entity.ToTable("UserSession");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.TokenHash).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Device).HasMaxLength(80).IsRequired();
            entity.HasIndex(x => x.TokenHash).IsUnique();
            entity.HasIndex(x => x.UserId);
            entity.HasOne<AppUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<HouseholdInvite>(entity =>
        {
            entity.ToTable("HouseholdInvite");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.CodeHash).HasMaxLength(64).IsRequired();
            entity.HasIndex(x => x.CodeHash).IsUnique();
            entity.HasIndex(x => x.HouseholdId);
            entity.HasIndex(x => x.ResetUserId);
            entity.HasOne<Household>().WithMany().HasForeignKey(x => x.HouseholdId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne<AppUser>().WithMany().HasForeignKey(x => x.ResetUserId).OnDelete(DeleteBehavior.Cascade);
        });

        // Removing a login also removes its private fitness log.
        modelBuilder.Entity<FitnessProfile>(entity =>
        {
            entity.ToTable("FitnessProfile");
            entity.HasKey(x => x.UserId);
            entity.Property(x => x.UserId).ValueGeneratedNever();
            entity.Property(x => x.Data).IsRequired();
            entity.Property(x => x.Version).IsConcurrencyToken();
            entity.HasOne<AppUser>().WithOne().HasForeignKey<FitnessProfile>(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<FitnessDay>(entity =>
        {
            entity.ToTable("FitnessDay");
            entity.HasKey(x => new { x.UserId, x.Date });
            entity.Property(x => x.Data).IsRequired();
            entity.Property(x => x.Version).IsConcurrencyToken();
            entity.HasOne<AppUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<FitnessWorkout>(entity =>
        {
            entity.ToTable("FitnessWorkout");
            entity.HasKey(x => new { x.UserId, x.StartedAt });
            entity.Property(x => x.Data).IsRequired();
            entity.HasOne<AppUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<FitnessShare>(entity =>
        {
            entity.ToTable("FitnessShare");
            entity.HasKey(x => new { x.OwnerId, x.ViewerId });
            entity.HasIndex(x => x.ViewerId);
            entity.HasOne<AppUser>().WithMany().HasForeignKey(x => x.OwnerId).OnDelete(DeleteBehavior.Cascade);
            // SQL Server allows only one cascade here. HouseholdMembers removes these when the viewer goes.
            entity.HasOne<AppUser>().WithMany().HasForeignKey(x => x.ViewerId).OnDelete(DeleteBehavior.NoAction);
        });

        modelBuilder.Entity<MaintenanceTask>(entity =>
        {
            entity.ToTable("MaintenanceTask");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Title).HasMaxLength(150).IsRequired();
            entity.Property(x => x.Asset).HasMaxLength(150).IsRequired();
            entity.Property(x => x.ModelNumber).HasMaxLength(150);
            entity.Property(x => x.ManualUrl).HasMaxLength(1000);
            entity.Property(x => x.Notes).HasMaxLength(1000);
        });

        modelBuilder.Entity<MaintenanceLog>(entity =>
        {
            entity.ToTable("MaintenanceLog");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Notes).HasMaxLength(1000);
            entity.HasOne<MaintenanceTask>().WithMany().HasForeignKey(x => x.MaintenanceTaskId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<RecurringExpense>(entity =>
        {
            entity.ToTable("RecurringExpense");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Description).HasMaxLength(200).IsRequired();
            entity.Property(x => x.Category).HasMaxLength(80).IsRequired();
            entity.Property(x => x.Amount).HasPrecision(12, 2);
        });
        modelBuilder.Entity<ReceiptImportRecord>(entity =>
        {
            entity.ToTable("ReceiptImportRecord");
            entity.HasKey(x => x.ReceiptHash);
            entity.Property(x => x.ReceiptHash).HasMaxLength(64).ValueGeneratedNever();
        });

        modelBuilder.Entity<HouseholdExpense>(entity =>
        {
            entity.ToTable("HouseholdExpense");
            entity.HasOne<RecurringExpense>().WithMany().HasForeignKey(x => x.RecurringExpenseId).OnDelete(DeleteBehavior.NoAction);
            entity.HasIndex(x => new { x.RecurringExpenseId, x.OccurrenceMonth }).IsUnique().HasFilter("[RecurringExpenseId] IS NOT NULL AND [OccurrenceMonth] IS NOT NULL");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Description).HasMaxLength(200).IsRequired();
            entity.Property(x => x.Category).HasMaxLength(80).IsRequired();
            entity.Property(x => x.Amount).HasPrecision(12, 2);
            entity.Property(x => x.Notes).HasMaxLength(1000);
        });

        modelBuilder.Entity<UtilityReading>(entity =>
        {
            entity.ToTable("UtilityReading");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.UtilityType).HasMaxLength(20).IsRequired();
            entity.Property(x => x.MeterName).HasMaxLength(100).IsRequired();
            entity.Property(x => x.Reading).HasPrecision(18, 3);
            entity.Property(x => x.Notes).HasMaxLength(500);
        });

        modelBuilder.Entity<PushSubscription>(entity => {
            entity.ToTable("PushSubscription");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.AccessToken).IsRequired().HasMaxLength(64);
            entity.Property(x => x.Endpoint).IsRequired().HasMaxLength(2000);
            entity.Property(x => x.P256dh).IsRequired().HasMaxLength(512);
            entity.Property(x => x.Auth).IsRequired().HasMaxLength(256);
            entity.HasIndex(x => x.Endpoint).IsUnique();
            entity.HasIndex(x => x.SessionId);
            // Signing a device out, or removing its owner, also ends its reminders.
            entity.HasOne<UserSession>().WithMany().HasForeignKey(x => x.SessionId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<PushDelivery>(entity => {
            entity.ToTable("PushDelivery");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.EventKey).IsRequired().HasMaxLength(300);
            entity.HasIndex(x => new { x.SubscriptionId, x.EventKey }).IsUnique();
            entity.HasOne(x => x.Subscription).WithMany().HasForeignKey(x => x.SubscriptionId).OnDelete(DeleteBehavior.Cascade);
        });
        modelBuilder.Entity<Chore>(entity =>
        {
            entity.ToTable("Chore");
            entity.HasKey(x => x.ChoreId);
            entity.Property(x => x.Title).HasMaxLength(150).IsRequired();
            entity.Property(x => x.AssignedTo).HasMaxLength(80);
            entity.Property(x => x.Recurrence).HasMaxLength(20).IsRequired();
            entity.HasIndex(x => new { x.IsCompleted, x.DueDate });
        });

        modelBuilder.Entity<Recipe>(entity =>
        {
            entity.ToTable("Recipe");

            entity.Property(x => x.ProteinGrams)
                .HasPrecision(18, 2);

            entity.Property(x => x.CarbohydrateGrams)
                .HasPrecision(18, 2);

            entity.Property(x => x.FatGrams)
                .HasPrecision(18, 2);
        });

        modelBuilder.Entity<RecipeType>()
            .ToTable("RecipeType");

        modelBuilder.Entity<Cuisine>()
            .ToTable("Cuisine");

        modelBuilder.Entity<RecipeRecipeType>()
            .ToTable("RecipeRecipeType");

        modelBuilder.Entity<RecipeCuisine>()
            .ToTable("RecipeCuisine");

        modelBuilder.Entity<Ingredient>()
        .ToTable("Ingredient");

        modelBuilder.Entity<RecipeIngredient>(entity =>
        {
            entity.ToTable("RecipeIngredient");

            entity.Property(x => x.Quantity)
                .HasPrecision(18, 2);
        });

        modelBuilder.Entity<RecipeStep>()
        .ToTable("RecipeStep");


        modelBuilder.Entity<RecipeRecipeType>()
            .HasKey(x => new
            {
                x.RecipeId,
                x.RecipeTypeId
            });

        modelBuilder.Entity<RecipeRecipeType>()
            .HasOne(x => x.Recipe)
            .WithMany(x => x.RecipeRecipeTypes)
            .HasForeignKey(x => x.RecipeId);

        modelBuilder.Entity<RecipeRecipeType>()
            .HasOne(x => x.RecipeType)
            .WithMany(x => x.RecipeRecipeTypes)
            .HasForeignKey(x => x.RecipeTypeId);


        modelBuilder.Entity<RecipeCuisine>()
            .HasKey(x => new
            {
                x.RecipeId,
                x.CuisineId
            });

        modelBuilder.Entity<RecipeCuisine>()
            .HasOne(x => x.Recipe)
            .WithMany(x => x.RecipeCuisines)
            .HasForeignKey(x => x.RecipeId);

        modelBuilder.Entity<RecipeCuisine>()
            .HasOne(x => x.Cuisine)
            .WithMany(x => x.RecipeCuisines)
            .HasForeignKey(x => x.CuisineId);

        modelBuilder.Entity<RecipeIngredient>()
            .HasOne(x => x.Recipe)
            .WithMany(x => x.RecipeIngredients)
            .HasForeignKey(x => x.RecipeId);

        modelBuilder.Entity<RecipeIngredient>()
            .HasOne(x => x.Ingredient)
            .WithMany(x => x.RecipeIngredients)
            .HasForeignKey(x => x.IngredientId);

        modelBuilder.Entity<RecipeStep>()
            .HasOne(x => x.Recipe)
            .WithMany(x => x.RecipeSteps)
            .HasForeignKey(x => x.RecipeId);

        modelBuilder.Entity<ShoppingList>(entity =>
        {
            entity.ToTable("ShoppingList");

            entity.HasKey(x => x.ShoppingListId);

            entity.Property(x => x.Name)
                .HasMaxLength(100)
                .IsRequired();
        });


        modelBuilder.Entity<ShoppingListItem>(entity =>
        {
            entity.ToTable("ShoppingListItem");

            entity.HasKey(x => x.ShoppingListItemId);

            entity.Property(x => x.Name)
                .HasMaxLength(150)
                .IsRequired();

            entity.Property(x => x.Quantity)
                .HasPrecision(10, 2);

            entity.Property(x => x.Unit)
                .HasMaxLength(50);

            entity.Property(x => x.PackageType).HasMaxLength(50);
            entity.Property(x => x.PackageSize).HasPrecision(10, 2);

            entity.Property(x => x.Notes)
                .HasMaxLength(250);

            entity.Property(x => x.Category)
                .HasMaxLength(100);


            entity.HasOne(x => x.ShoppingList)
                .WithMany(x => x.Items)
                .HasForeignKey(x => x.ShoppingListId)
                .OnDelete(DeleteBehavior.Cascade);


            entity.HasOne(x => x.Ingredient)
                .WithMany()
                .HasForeignKey(x => x.IngredientId)
                .OnDelete(DeleteBehavior.NoAction);
        });

        modelBuilder.Entity<ShoppingCatalogItem>(entity =>
        {
            entity.ToTable("ShoppingCatalogItem");

            entity.HasKey(x => x.ShoppingCatalogItemId);

            entity.Property(x => x.Name)
                .HasMaxLength(150)
                .IsRequired();

            entity.Property(x => x.NormalizedName)
                .HasMaxLength(150)
                .IsRequired();

            entity.Property(x => x.DefaultUnit)
                .HasMaxLength(50);

            entity.Property(x => x.Category)
                .HasMaxLength(100);

            entity.Property(x => x.DefaultNotes)
                .HasMaxLength(250);

            entity.HasIndex(x => x.NormalizedName)
                .IsUnique();
        });

        modelBuilder.Entity<ShoppingListItem>()
            .HasOne(x =>
                x.ShoppingCatalogItem)
            .WithMany(x =>
                x.ShoppingListItems)
            .HasForeignKey(x =>
                x.ShoppingCatalogItemId)
            .OnDelete(DeleteBehavior.NoAction);

        modelBuilder.Entity<PantryItem>(entity =>
        {
            entity.ToTable("PantryItem");

            entity.HasKey(x => x.PantryItemId);

            entity.Property(x => x.Name)
                .HasMaxLength(150)
                .IsRequired();

            entity.Property(x => x.NormalizedName)
                .HasMaxLength(150)
                .IsRequired();

            entity.Property(x => x.Quantity)
                .HasPrecision(10, 2);

            entity.Property(x => x.Unit)
                .HasMaxLength(50);

            entity.Property(x => x.PackageType).HasMaxLength(50);
            entity.Property(x => x.PackageSize).HasPrecision(10, 2);

            entity.Property(x => x.Category)
                .HasMaxLength(100);

            entity.Property(x => x.StorageLocation)
                .HasMaxLength(50)
                .IsRequired();

            entity.Property(x => x.LowStockThreshold)
                .HasPrecision(10, 2);

            entity.Property(x => x.Notes)
                .HasMaxLength(250);

            entity.Property(x => x.Source)
                .HasMaxLength(30)
                .IsRequired();

            entity.HasIndex(x => x.NormalizedName);
            entity.HasIndex(x => x.ExpiryDate);

            entity.HasOne(x => x.ShoppingCatalogItem)
                .WithMany()
                .HasForeignKey(x => x.ShoppingCatalogItemId)
                .OnDelete(DeleteBehavior.NoAction);
        });

        modelBuilder.Entity<CookedRecipe>(entity =>
        {
            entity.ToTable("CookedRecipe");
            entity.HasKey(x => x.CookedRecipeId);
            entity.Property(x => x.Servings).HasPrecision(10, 2);
            entity.HasIndex(x => x.MealPlanEntryId);
            entity.HasOne(x => x.Recipe).WithMany()
                .HasForeignKey(x => x.RecipeId).OnDelete(DeleteBehavior.NoAction);
        });

        modelBuilder.Entity<CookedIngredientUsage>(entity =>
        {
            entity.ToTable("CookedIngredientUsage");
            entity.HasKey(x => x.CookedIngredientUsageId);
            entity.Property(x => x.IngredientName).HasMaxLength(150).IsRequired();
            entity.Property(x => x.Quantity).HasPrecision(10, 2);
            entity.Property(x => x.Unit).HasMaxLength(50);
            entity.HasIndex(x => x.PantryItemId);
            entity.HasOne(x => x.CookedRecipe).WithMany(x => x.Usages)
                .HasForeignKey(x => x.CookedRecipeId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<MealPlanEntry>(entity =>
         {
             entity.ToTable("MealPlanEntry");

             entity.HasKey(x => x.MealPlanEntryId);

             entity.Property(x => x.MealType)
                 .HasMaxLength(50)
                 .IsRequired();

             entity.Property(x => x.Slot).HasDefaultValue(1);
             entity.HasIndex(x => new { x.PlanDate, x.MealType, x.Slot })
                 .IsUnique();

             entity.HasOne(x => x.Recipe)
                  .WithMany(x => x.MealPlanEntries)
                  .HasForeignKey(x => x.RecipeId)
                  .OnDelete(DeleteBehavior.NoAction);
         });
    }
}