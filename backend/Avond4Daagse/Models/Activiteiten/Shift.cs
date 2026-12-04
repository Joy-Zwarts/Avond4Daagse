using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Shift
{
    public int ShiftId { get; set; }

    public string TypeShift { get; set; } = string.Empty;

    public DateOnly Datum { get; set; }

    public TimeOnly Begintijd { get; set; }

    public TimeOnly Eindtijd { get; set; }

    public int BenodigdeMedewerkers { get; set; }

    [JsonIgnore]
    public ICollection<ShiftAanmelding> Aanmeldingen { get; set; }
        = new List<ShiftAanmelding>();
}