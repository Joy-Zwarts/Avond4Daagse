using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class StempelkaartAanvraag
{
    public int AanvraagId { get; set; }

    public int SchoolaccountId { get; set; }

    public DateTime AanvraagDatum { get; set; }

    public int AantalKaarten { get; set; }

    public string Status { get; set; } = "In behandeling";

    [JsonIgnore]
    public Schoolaccount? Schoolaccount { get; set; }
}