using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Recht
{
    public int RechtId { get; set; }

    public string RechtNaam { get; set; } = string.Empty;

    [JsonIgnore]
    public ICollection<RolRecht> RolRechten { get; set; }
        = new List<RolRecht>();
}