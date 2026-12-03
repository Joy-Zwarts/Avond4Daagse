using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Activiteit
{
    public int ActiviteitId { get; set; }

    public string ActiviteitTitel { get; set; } = string.Empty;

    public DateOnly Datum { get; set; }

    public TimeOnly Tijd { get; set; }

    public string Adres { get; set; } = string.Empty;

    public string Notitie { get; set; } = string.Empty;

    [JsonIgnore]
    public ICollection<ActiviteitToewijzing> Toewijzingen { get; set; }
        = new List<ActiviteitToewijzing>();
}