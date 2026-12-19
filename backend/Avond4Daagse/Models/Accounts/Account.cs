using Avond4Daagse.Models.AuthIdentity;
using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Account
{
    public int AccountId { get; set; }

    public Guid IdentityUserId { get; set; }

    public string Voornaam { get; set; } = string.Empty;

    public string Achternaam { get; set; } = string.Empty;

    public string Emailadres { get; set; } = string.Empty;

    public string Telefoonnummer { get; set; } = string.Empty;

    public DateOnly? Geboortedatum { get; set; }

    public bool Actief { get; set; } = true;

    [JsonIgnore]
    public User IdentityUser { get; set; } = null!;

    [JsonIgnore]
    public Medewerkersaccount? Medewerkersaccount { get; set; }

    [JsonIgnore]
    public Schoolaccount? Schoolaccount { get; set; }
}