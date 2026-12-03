using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Account
{
    public int AccountId { get; set; }

    public string Voornaam { get; set; } = string.Empty;

    public string Achternaam { get; set; } = string.Empty;

    public string Emailadres { get; set; } = string.Empty;

    public string Telefoonnummer { get; set; } = string.Empty;

    public DateOnly Geboortedatum { get; set; }

    [JsonIgnore]
    public string WachtwoordHash { get; set; } = string.Empty;

    public bool Actief { get; set; }
}