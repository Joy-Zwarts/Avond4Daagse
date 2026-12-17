using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authorization;
using Avond4Daagse.Authorization;
using Microsoft.AspNetCore.Authorization;

namespace Avond4Daagse.Controllers;


[Authorize(Policy = Permissions.RollenEnRechtenBeheren)]
[ApiController]
[Route("api/[controller]")]
public class RollenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public RollenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var rollen = await _context.Rollen
            .Include(r => r.RolRechten)
                .ThenInclude(rr => rr.Recht)
            .AsNoTracking()
            .ToListAsync();

        return Ok(rollen);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var rol = await _context.Rollen
            .Include(r => r.RolRechten)
                .ThenInclude(rr => rr.Recht)
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.RolId == id);

        if (rol is null)
        {
            return NotFound("De rol bestaat niet.");
        }

        return Ok(rol);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Rol rol)
    {
        var bestaatAl = await _context.Rollen
            .AnyAsync(r => r.RolTitel == rol.RolTitel);

        if (bestaatAl)
        {
            return Conflict("Deze rol bestaat al.");
        }

        _context.Rollen.Add(rol);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = rol.RolId },
            rol);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] Rol updatedRol)
    {
        var rol = await _context.Rollen.FindAsync(id);

        if (rol is null)
        {
            return NotFound("De rol bestaat niet.");
        }

        var bestaatAl = await _context.Rollen
            .AnyAsync(r =>
                r.RolId != id &&
                r.RolTitel == updatedRol.RolTitel);

        if (bestaatAl)
        {
            return Conflict("Deze rol bestaat al.");
        }

        rol.RolTitel = updatedRol.RolTitel;

        await _context.SaveChangesAsync();

        return Ok(rol);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var rol = await _context.Rollen.FindAsync(id);

        if (rol is null)
        {
            return NotFound("De rol bestaat niet.");
        }

        var heeftMedewerkers = await _context.MedewerkersaccountRollen
            .AnyAsync(mr => mr.RolId == id);

        if (heeftMedewerkers)
        {
            return Conflict(
                "Deze rol kan niet worden verwijderd omdat hij aan medewerkersaccounts gekoppeld is.");
        }

        var heeftRechten = await _context.RolRechten
            .AnyAsync(rr => rr.RolId == id);

        if (heeftRechten)
        {
            return Conflict(
                "Deze rol kan niet worden verwijderd omdat er rechten aan gekoppeld zijn.");
        }

        _context.Rollen.Remove(rol);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}