using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ClockPet.Api;

[ApiController, Route("api/auth")]
public sealed class AuthController(SignInManager<ApplicationUser> signIn, UserManager<ApplicationUser> users) : ControllerBase
{
    [HttpPost("login")]
    public async Task<ActionResult<UserDto>> Login(LoginRequest request)
    {
        var user = await users.FindByNameAsync(request.Username);
        if (user is null || !user.Active || !await users.CheckPasswordAsync(user, request.Password)) return Unauthorized(new { message = "Usuário ou senha inválidos." });
        await signIn.SignInAsync(user, true);
        return Ok(user.ToDto((await users.GetRolesAsync(user)).Single()));
    }

    [Authorize, HttpPost("logout")]
    public async Task<IActionResult> Logout() { await signIn.SignOutAsync(); return NoContent(); }

    [Authorize, HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me()
    {
        var user = await users.GetUserAsync(User);
        if (user is null || !user.Active) return Unauthorized();
        return Ok(user.ToDto((await users.GetRolesAsync(user)).Single()));
    }
}

[ApiController, Authorize(Roles = "Admin"), Route("api/users")]
public sealed class UsersController(UserManager<ApplicationUser> users) : ControllerBase
{
    [HttpGet] public async Task<IEnumerable<UserDto>> List() => (await users.Users.OrderBy(x => x.UserName).ToListAsync()).Select(async u => u.ToDto((await users.GetRolesAsync(u)).Single())).Select(x => x.Result);
    [HttpGet("{id}")] public async Task<ActionResult<UserDto>> Get(string id) { var u = await users.FindByIdAsync(id); return u is null ? NotFound() : Ok(u.ToDto((await users.GetRolesAsync(u)).Single())); }
    [HttpPost] public async Task<ActionResult<UserDto>> Create(UserRequest request)
    {
        if (request.Role is not ("Admin" or "User")) return BadRequest(new { message = "Role inválida." });
        var user = new ApplicationUser { UserName = request.Username.Trim(), Active = request.Active };
        var result = await users.CreateAsync(user, request.Password!);
        if (!result.Succeeded) return BadRequest(result.Errors);
        await users.AddToRoleAsync(user, request.Role);
        return CreatedAtAction(nameof(Get), new { id = user.Id }, user.ToDto(request.Role));
    }
    [HttpPut("{id}")] public async Task<IActionResult> Update(string id, UserUpdateRequest request)
    {
        if (request.Role is not ("Admin" or "User")) return BadRequest(new { message = "Role inválida." });
        var user = await users.FindByIdAsync(id); if (user is null) return NotFound();
        user.UserName = request.Username.Trim(); user.Active = request.Active;
        var result = await users.UpdateAsync(user); if (!result.Succeeded) return BadRequest(result.Errors);
        if (!string.IsNullOrWhiteSpace(request.Password)) { result = await users.RemovePasswordAsync(user); if (result.Succeeded) result = await users.AddPasswordAsync(user, request.Password); if (!result.Succeeded) return BadRequest(result.Errors); }
        await users.RemoveFromRolesAsync(user, await users.GetRolesAsync(user)); await users.AddToRoleAsync(user, request.Role);
        return NoContent();
    }
    [HttpDelete("{id}")] public async Task<IActionResult> Deactivate(string id) { var u = await users.FindByIdAsync(id); if (u is null) return NotFound(); u.Active = false; await users.UpdateAsync(u); return NoContent(); }
}

[ApiController, Authorize, Route("api/projects")]
public sealed class ProjectsController(AppDbContext db) : ControllerBase
{
    private bool Admin => User.IsInRole("Admin");
    [HttpGet] public async Task<IEnumerable<ProjectDto>> List() => (await db.Projects.Where(x => Admin || x.Active).OrderBy(x => x.Name).ToListAsync()).Select(x => x.ToDto());
    [HttpGet("{id}")] public async Task<ActionResult<ProjectDto>> Get(int id) { var p = await db.Projects.FindAsync(id); return p is null || (!Admin && !p.Active) ? NotFound() : Ok(p.ToDto()); }
    [Authorize(Roles = "Admin"), HttpPost] public async Task<ActionResult<ProjectDto>> Create(ProjectRequest r) { var p = new Project { Name = r.Name.Trim(), Description = r.Description?.Trim(), Color = r.Color.Trim(), Active = r.Active }; db.Projects.Add(p); await db.SaveChangesAsync(); return CreatedAtAction(nameof(Get), new { id = p.Id }, p.ToDto()); }
    [Authorize(Roles = "Admin"), HttpPut("{id}")] public async Task<IActionResult> Update(int id, ProjectRequest r) { var p = await db.Projects.FindAsync(id); if (p is null) return NotFound(); p.Name = r.Name.Trim(); p.Description = r.Description?.Trim(); p.Color = r.Color.Trim(); p.Active = r.Active; await db.SaveChangesAsync(); return NoContent(); }
    [Authorize(Roles = "Admin"), HttpDelete("{id}")] public async Task<IActionResult> Deactivate(int id) { var p = await db.Projects.FindAsync(id); if (p is null) return NotFound(); p.Active = false; await db.SaveChangesAsync(); return NoContent(); }
}
