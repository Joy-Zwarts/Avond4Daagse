using Avond4Daagse.Data;
using Avond4Daagse.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Avond4Daagse.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ScholenController : ControllerBase
{
    private readonly Avond4DaagseDbContext _context;

    public ScholenController(Avond4DaagseDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var scholen = await _context.Scholen
            .Include(s => s.Groepen)
                .ThenInclude(g => g.Klassen)
            .AsNoTracking()
            .ToListAsync();

        return Ok(scholen);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var school = await _context.Scholen
            .Include(s => s.Groepen)
                .ThenInclude(g => g.Klassen)
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.SchoolId == id);

        if (school is null)
        {
            return NotFound("De school bestaat niet.");
        }

        return Ok(school);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] School school)
    {
        _context.Scholen.Add(school);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = school.SchoolId },
            school);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] School updatedSchool)
    {
        var school = await _context.Scholen.FindAsync(id);

        if (school is null)
        {
            return NotFound("De school bestaat niet.");
        }

        school.NaamSchool = updatedSchool.NaamSchool;
        school.LocatieSchool = updatedSchool.LocatieSchool;

        await _context.SaveChangesAsync();

        return Ok(school);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var school = await _context.Scholen.FindAsync(id);

        if (school is null)
        {
            return NotFound("De school bestaat niet.");
        }

        var heeftGroepen = await _context.Groepen
            .AnyAsync(g => g.SchoolId == id);

        if (heeftGroepen)
        {
            return Conflict(
                "Deze school kan niet worden verwijderd omdat er groepen aan gekoppeld zijn.");
        }

        var heeftSchoolaccount = await _context.Schoolaccounts
            .AnyAsync(s => s.SchoolId == id);

        if (heeftSchoolaccount)
        {
            return Conflict(
                "Deze school kan niet worden verwijderd omdat er een schoolaccount aan gekoppeld is.");
        }

        _context.Scholen.Remove(school);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}