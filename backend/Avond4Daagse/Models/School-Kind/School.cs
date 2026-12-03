using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class School
{
    public int SchoolId { get; set; }
    public string NaamSchool { get; set; } = string.Empty;
    public string LocatieSchool { get; set; } = string.Empty;

    [JsonIgnore]
    public ICollection<Groep> Groepen { get; set; } = new List<Groep>();
}