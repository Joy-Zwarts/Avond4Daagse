    using Avond4Daagse.Data;
    using Avond4Daagse.Models;
    using Avond4Daagse.Models.AuthIdentity;
    using Microsoft.AspNetCore.Authorization;
    using Microsoft.AspNetCore.Identity;
    using Microsoft.AspNetCore.Mvc;
    using Microsoft.EntityFrameworkCore;

    namespace Avond4Daagse.Controllers;

    [ApiController]
    [Authorize]
    [Route("api/me")]
    public class MeController : ControllerBase
    {
        private const long MaxProfilePhotoSize = 5 * 1024 * 1024;

        private readonly UserManager<User> _userManager;
        private readonly Avond4DaagseDbContext _context;
        private readonly IWebHostEnvironment _environment;

        public MeController(
            UserManager<User> userManager,
            Avond4DaagseDbContext context,
            IWebHostEnvironment environment)
        {
            _userManager = userManager;
            _context = context;
            _environment = environment;
        }

        [HttpGet]
        public async Task<IActionResult> GetMijnAccount()
        {
            var user = await _userManager.GetUserAsync(User);

            if (user is null)
            {
                return Unauthorized();
            }

            var account = await GetAccountAsync(user.Id);

            var identityRollen =
                await _userManager.GetRolesAsync(user);

            var effectieveRollen =
                await GetEffectieveRollenAsync(
                    account,
                    identityRollen);

            var permissions =
                await GetPermissionsAsync(effectieveRollen);

            return Ok(
                ToResponse(
                    user,
                    account,
                    effectieveRollen,
                    permissions));
        }

        [HttpPut]
        public async Task<IActionResult> UpdateMijnAccount(
            [FromBody] UpdateMijnAccountRequest request)
        {
            var user = await _userManager.GetUserAsync(User);

            if (user is null)
            {
                return Unauthorized();
            }

            user.Voornaam = request.Voornaam.Trim();
            user.Achternaam = request.Achternaam.Trim();
            user.Geboortedatum = request.Geboortedatum;
            user.Woonplaats = request.Woonplaats?.Trim();
            user.PhoneNumber = request.Telefoonnummer?.Trim();

            var userResult = await _userManager.UpdateAsync(user);

            if (!userResult.Succeeded)
            {
                return BadRequest(
                    userResult.Errors.Select(error => error.Description));
            }

            var account = await GetAccountAsync(user.Id);

            if (account is not null)
            {
                account.Voornaam = user.Voornaam;
                account.Achternaam = user.Achternaam;
                account.Telefoonnummer = user.PhoneNumber ?? string.Empty;

                if (request.Geboortedatum.HasValue)
                {
                    account.Geboortedatum = request.Geboortedatum.Value;
                }

                await _context.SaveChangesAsync();
            }

            var identityRollen =
                await _userManager.GetRolesAsync(user);

            var effectieveRollen =
                await GetEffectieveRollenAsync(
                    account,
                    identityRollen);

            var permissions =
                await GetPermissionsAsync(effectieveRollen);

            return Ok(
                ToResponse(
                    user,
                    account,
                    effectieveRollen,
                    permissions));
        }

        [HttpPost("profile-photo")]
        [RequestSizeLimit(MaxProfilePhotoSize)]
        public async Task<IActionResult> UploadProfilePhoto(
            IFormFile bestand)
        {
            if (bestand is null || bestand.Length == 0)
            {
                return BadRequest("Selecteer een profielfoto.");
            }

            if (bestand.Length > MaxProfilePhotoSize)
            {
                return BadRequest(
                    "De profielfoto mag maximaal 5 MB groot zijn.");
            }

            var toegestaneExtensies = new[]
            {
                ".jpg",
                ".jpeg",
                ".png"
            };

            var extensie = Path.GetExtension(bestand.FileName);

            if (!toegestaneExtensies.Contains(
                    extensie,
                    StringComparer.OrdinalIgnoreCase))
            {
                return BadRequest(
                    "Alleen JPG-, JPEG- en PNG-bestanden zijn toegestaan.");
            }

            var toegestaneContentTypes = new[]
            {
                "image/jpeg",
                "image/png"
            };

            if (!toegestaneContentTypes.Contains(
                    bestand.ContentType,
                    StringComparer.OrdinalIgnoreCase))
            {
                return BadRequest(
                    "Het bestandstype van de profielfoto is ongeldig.");
            }

            var user = await _userManager.GetUserAsync(User);

            if (user is null)
            {
                return Unauthorized();
            }

            var account = await _context.Accounts
                .Include(a => a.Medewerkersaccount)
                .FirstOrDefaultAsync(a =>
                    a.IdentityUserId == user.Id);

            if (account is null)
            {
                return BadRequest(
                    "Er is geen gekoppeld account gevonden.");
            }

            if (account.Medewerkersaccount is null)
            {
                return BadRequest(
                    "Je hebt geen medewerkersaccount.");
            }

            var uploadMap = Path.Combine(
                _environment.WebRootPath ?? Path.Combine(
                    _environment.ContentRootPath,
                    "wwwroot"),
                "profile-photos");

            Directory.CreateDirectory(uploadMap);

            VerwijderOudeProfielfoto(
                account.Medewerkersaccount.Profielfoto);

            var bestandsnaam =
                $"profile-{account.AccountId}-{Guid.NewGuid():N}{extensie.ToLowerInvariant()}";

            var volledigPad = Path.Combine(
                uploadMap,
                bestandsnaam);

            await using (var stream = new FileStream(
                volledigPad,
                FileMode.CreateNew))
            {
                await bestand.CopyToAsync(stream);
            }

            account.Medewerkersaccount.Profielfoto =
                $"/profile-photos/{bestandsnaam}";

            await _context.SaveChangesAsync();

            var identityRollen =
                await _userManager.GetRolesAsync(user);

            var effectieveRollen =
                await GetEffectieveRollenAsync(
                    account,
                    identityRollen);

            var permissions =
                await GetPermissionsAsync(effectieveRollen);

            return Ok(new
            {
                Profielfoto = account.Medewerkersaccount.Profielfoto,

                Account = ToResponse(
                    user,
                    account,
                    effectieveRollen,
                    permissions)
            });
        }

        [HttpPut("password")]
        public async Task<IActionResult> ChangePassword(
            [FromBody] ChangePasswordRequest request)
        {
            var user = await _userManager.GetUserAsync(User);

            if (user is null)
            {
                return Unauthorized();
            }

            var result = await _userManager.ChangePasswordAsync(
                user,
                request.HuidigWachtwoord,
                request.NieuwWachtwoord);

            if (!result.Succeeded)
            {
                return BadRequest(
                    result.Errors.Select(error => error.Description));
            }

            return NoContent();
        }

        private async Task<Account?> GetAccountAsync(Guid userId)
        {
            return await _context.Accounts
                .Include(account => account.Medewerkersaccount)
                .Include(account => account.Schoolaccount)
                    .ThenInclude(schoolaccount => schoolaccount!.School)
                .AsNoTracking()
                .FirstOrDefaultAsync(account =>
                    account.IdentityUserId == userId);
        }

        private void VerwijderOudeProfielfoto(
            string? oudeProfielfoto)
        {
            if (string.IsNullOrWhiteSpace(oudeProfielfoto))
            {
                return;
            }

            var relatiefPad = oudeProfielfoto
                .TrimStart('/')
                .Replace(
                    '/',
                    Path.DirectorySeparatorChar);

            var volledigPad = Path.Combine(
                _environment.WebRootPath ?? Path.Combine(
                    _environment.ContentRootPath,
                    "wwwroot"),
                relatiefPad);

            if (System.IO.File.Exists(volledigPad))
            {
                System.IO.File.Delete(volledigPad);
            }
        }

        private static object ToResponse(
            User user,
            Account? account,
            IEnumerable<string> rollen,
            IEnumerable<string> permissions)
        {
            return new
            {
                user.Id,
                user.Email,
                user.Voornaam,
                user.Achternaam,
                user.Geboortedatum,
                user.Woonplaats,
                Telefoonnummer = user.PhoneNumber,
                user.Actief,

                Rollen = rollen
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .OrderBy(rol => rol)
                    .ToArray(),

                Permissions = permissions
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .OrderBy(permission => permission)
                    .ToArray(),

                Account = account is null
                    ? null
                    : new
                    {
                        account.AccountId,
                        account.Actief,

                        Medewerkersaccount =
                            account.Medewerkersaccount is null
                                ? null
                                : new
                                {
                                    account.Medewerkersaccount.Personeelsnummer,
                                    account.Medewerkersaccount.Profielfoto
                                },

                        Schoolaccount =
                            account.Schoolaccount is null
                                ? null
                                : new
                                {
                                    AccountId = account.Schoolaccount.AccountId,
                                    SchoolId = account.Schoolaccount.SchoolId,
                                    account.Schoolaccount.BestuurslidNummer,

                                    School =
                                        account.Schoolaccount.School is null
                                            ? null
                                            : new
                                            {
                                                SchoolId =
                                                    account.Schoolaccount.School.SchoolId,
                                                NaamSchool =
                                                    account.Schoolaccount.School.NaamSchool
                                            }
                                }
                    }
            };
        }

    private async Task<string[]> GetEffectieveRollenAsync(
        Account? account,
        IList<string> identityRollen)
    {
        var rollen = identityRollen
            .Where(rol => !string.IsNullOrWhiteSpace(rol))
            .ToList();

        if (account?.Medewerkersaccount is not null)
        {
            var medewerkersrollen =
                await _context.MedewerkersaccountRollen
                    .Where(mr =>
                        mr.AccountId == account.AccountId &&
                        mr.Rol != null)
                    .Select(mr => mr.Rol!.RolTitel)
                    .ToListAsync();

            rollen.AddRange(medewerkersrollen);
        }

        return rollen
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(rol => rol)
            .ToArray();
    }

    private async Task<string[]> GetPermissionsAsync(
        string[] rollen)
    {
        var rechten = await _context.RolRechten
            .Where(rr =>
                rr.Rol != null &&
                rr.Recht != null &&
                rollen.Contains(rr.Rol.RolTitel))
            .Select(rr => rr.Recht!.RechtNaam)
            .ToListAsync();

        return rechten
            .Where(recht => !string.IsNullOrWhiteSpace(recht))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(recht => recht)
            .ToArray();
    }
}

    public sealed record UpdateMijnAccountRequest(
        string Voornaam,
        string Achternaam,
        DateOnly? Geboortedatum,
        string? Woonplaats,
        string? Telefoonnummer);

    public sealed record ChangePasswordRequest(
        string HuidigWachtwoord,
        string NieuwWachtwoord);