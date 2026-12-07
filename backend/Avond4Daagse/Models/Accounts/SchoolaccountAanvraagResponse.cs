namespace Avond4Daagse.Models;

public class SchoolaccountAanvraagResponse
{
    public int AanvraagId { get; set; }
    public int SchoolaccountId { get; set; }
    public DateTime AanvraagDatum { get; set; }
    public string Status { get; set; } = string.Empty;
    public string Voornaam { get; set; } = string.Empty;
    public string Achternaam { get; set; } = string.Empty;
    public string Emailadres { get; set; } = string.Empty;
    public string Telefoonnummer { get; set; } = string.Empty;
    public string Schoolnaam { get; set; } = string.Empty;
}