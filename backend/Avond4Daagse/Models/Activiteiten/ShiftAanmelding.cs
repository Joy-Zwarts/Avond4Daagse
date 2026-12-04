using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class ShiftAanmelding
{
    public int ShiftId { get; set; }

    public int MedewerkersaccountId { get; set; }

    [JsonIgnore]
    public Shift? Shift { get; set; }

    [JsonIgnore]
    public Medewerkersaccount? Medewerkersaccount { get; set; }
}