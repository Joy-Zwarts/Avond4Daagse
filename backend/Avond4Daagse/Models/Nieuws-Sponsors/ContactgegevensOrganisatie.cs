namespace Avond4Daagse.Models;

public class ContactgegevensOrganisatie
{
    public int ContactgegevensId { get; set; }

    public string Emailadres { get; set; } = string.Empty;

    public string Telefoonnummer { get; set; } = string.Empty;

    public string Beschikbaarheid { get; set; } = string.Empty;
}