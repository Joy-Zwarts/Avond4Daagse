namespace Avond4Daagse.Models;

public class Sponsor
{
    public int SponsorId { get; set; }

    public string SponsorNaam { get; set; } = string.Empty;

    public string Beschrijving { get; set; } = string.Empty;

    public string LogoUrl { get; set; } = string.Empty;

    public string WebsiteUrl { get; set; } = string.Empty;
}