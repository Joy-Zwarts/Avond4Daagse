using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class RolRecht
{
    public int RolId { get; set; }

    public int RechtId { get; set; }

    [JsonIgnore]
    public Rol? Rol { get; set; }

    [JsonIgnore]
    public Recht? Recht { get; set; }
}