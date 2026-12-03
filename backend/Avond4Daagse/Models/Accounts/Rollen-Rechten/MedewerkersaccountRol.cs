using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class MedewerkersaccountRol
{
    public int AccountId { get; set; }

    public int RolId { get; set; }

    [JsonIgnore]
    public Medewerkersaccount? Medewerkersaccount { get; set; }

    [JsonIgnore]
    public Rol? Rol { get; set; }
}