namespace Avond4Daagse.Models;

public class Nieuwsbericht
{
    public int NieuwsberichtId { get; set; }

    public int MedewerkersaccountId { get; set; }

    public string NieuwsTitel { get; set; } = string.Empty;

    public string Beschrijving { get; set; } = string.Empty;

    public string ThumbnailImage { get; set; } = string.Empty;

    public string Inhoud { get; set; } = string.Empty;

    public DateTime PublicatieDatum { get; set; }

    public bool NieuwsbriefUpdate { get; set; }
}