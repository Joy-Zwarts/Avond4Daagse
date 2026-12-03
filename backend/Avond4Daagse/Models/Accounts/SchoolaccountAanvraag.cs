using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class SchoolaccountAanvraag
{
    public int AanvraagId { get; set; }

    public int SchoolaccountId { get; set; }

    public DateTime AanvraagDatum { get; set; }

    public string Status { get; set; } = "In behandeling";

    [JsonIgnore]
    public Schoolaccount? Schoolaccount { get; set; }
}