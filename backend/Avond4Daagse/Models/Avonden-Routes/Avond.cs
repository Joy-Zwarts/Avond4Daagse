using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Avond
{
    public int AvondId { get; set; }

    public int Avond4DaagseId { get; set; }

    public int Avondnummer { get; set; }

    public DateOnly Datum { get; set; }

    public TimeOnly Starttijd { get; set; }

    public TimeOnly Eindtijd { get; set; }

    [JsonIgnore]
    public Avond4Daagse? Avond4Daagse { get; set; }

    [JsonIgnore]
    public ICollection<AvondRoute> AvondRoutes { get; set; } = new List<AvondRoute>();
}