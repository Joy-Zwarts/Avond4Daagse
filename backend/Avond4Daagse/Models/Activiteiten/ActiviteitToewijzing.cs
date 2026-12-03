using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class ActiviteitToewijzing
{
    public int ActiviteitId { get; set; }

    public int MedewerkersaccountId { get; set; }

    [JsonIgnore]
    public Activiteit? Activiteit { get; set; }

    [JsonIgnore]
    public Medewerkersaccount? Medewerkersaccount { get; set; }
}