using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Medewerkersaccount
{
    public int AccountId { get; set; }

    public string Personeelsnummer { get; set; } = string.Empty;
    public string Profielfoto { get; set; } = string.Empty;

    [JsonIgnore]
    public Account? Account { get; set; }

    [JsonIgnore]
    public ICollection<MedewerkersaccountRol> Rollen { get; set; }
        = new List<MedewerkersaccountRol>();
}