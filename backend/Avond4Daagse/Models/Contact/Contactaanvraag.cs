using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Contactaanvraag
{
    public int ContactaanvraagId { get; set; }

    public string NaamPersoon { get; set; } = string.Empty;

    public string Emailadres { get; set; } = string.Empty;

    public string Onderwerp { get; set; } = string.Empty;

    public string Bericht { get; set; } = string.Empty;

    public DateTime Datum { get; set; }

    public string Status { get; set; } = "Nieuw";

    [JsonIgnore]
    public ICollection<Contactreactie> Reacties { get; set; }
        = new List<Contactreactie>();
}