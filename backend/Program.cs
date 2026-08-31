using ClockPet.Api;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));
builder.Services.AddIdentity<ApplicationUser, IdentityRole>(o => { o.Password.RequiredLength = 8; o.User.RequireUniqueEmail = false; o.SignIn.RequireConfirmedAccount = false; })
    .AddEntityFrameworkStores<AppDbContext>().AddDefaultTokenProviders();
builder.Services.ConfigureApplicationCookie(o => { o.Cookie.Name = "clockpet.auth"; o.Cookie.HttpOnly = true; o.Cookie.SameSite = SameSiteMode.Lax; o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = StatusCodes.Status401Unauthorized; return Task.CompletedTask; }; o.Events.OnRedirectToAccessDenied = c => { c.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; }; });
builder.Services.AddScoped<TimeEntryService>();
builder.Services.AddScoped<ExcelHoursReportService>();
builder.Services.AddControllers();
builder.Services.AddProblemDetails();

var app = builder.Build();
app.UseExceptionHandler(error => error.Run(async context => { var exception = context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error; context.Response.StatusCode = exception is KeyNotFoundException ? 404 : exception is System.ComponentModel.DataAnnotations.ValidationException ? 400 : 500; await context.Response.WriteAsJsonAsync(new { message = exception?.Message ?? "Erro inesperado." }); }));
app.UseForwardedHeaders(); app.UseAuthentication(); app.UseAuthorization(); app.MapControllers();

using (var scope = app.Services.CreateScope()) {
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
    var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
    foreach (var role in new[] { "Admin", "User" }) if (!await roleManager.RoleExistsAsync(role)) await roleManager.CreateAsync(new IdentityRole(role));
    var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>(); var username = app.Configuration["SEED_ADMIN_USERNAME"] ?? "admin"; var password = app.Configuration["SEED_ADMIN_PASSWORD"];
    if (password is not null && await users.FindByNameAsync(username) is null) { var user = new ApplicationUser { UserName = username, Active = true }; var result = await users.CreateAsync(user, password); if (!result.Succeeded) throw new InvalidOperationException(string.Join("; ", result.Errors.Select(x => x.Description))); await users.AddToRoleAsync(user, "Admin"); }
}
app.Run();
