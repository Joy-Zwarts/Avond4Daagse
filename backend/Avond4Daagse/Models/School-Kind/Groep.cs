using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Groep
{
    public int GroepId { get; set; }
    public int SchoolId { get; set; }
    public string GroepNaam { get; set; } = string.Empty;
    public string Schooljaar { get; set; } = string.Empty;

    [JsonIgnore]
    public School? School { get; set; }

    [JsonIgnore]
    public ICollection<Klas> Klassen { get; set; } = new List<Klas>();
}