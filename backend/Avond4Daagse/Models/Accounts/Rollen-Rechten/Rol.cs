using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Rol
{
    public int RolId { get; set; }

    public string RolTitel { get; set; } = string.Empty;

    [JsonIgnore]
    public ICollection<MedewerkersaccountRol> MedewerkersaccountRollen { get; set; }
        = new List<MedewerkersaccountRol>();

    [JsonIgnore]
    public ICollection<RolRecht> RolRechten { get; set; }
        = new List<RolRecht>();
}