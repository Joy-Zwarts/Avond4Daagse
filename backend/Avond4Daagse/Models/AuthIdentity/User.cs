using Microsoft.AspNetCore.Identity;

namespace Avond4Daagse.Models.AuthIdentity;

public class User : IdentityUser<Guid>
{
    public string Voornaam { get; set; } = string.Empty;

    public string Achternaam { get; set; } = string.Empty;

    public DateOnly? Geboortedatum { get; set; }

    public string? Woonplaats { get; set; }

    public bool Actief { get; set; } = true;
}