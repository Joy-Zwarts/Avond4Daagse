namespace Avond4Daagse.Models;

public class Avond4Daagse
{
    public int Avond4DaagseId { get; set; }

    public string Naam { get; set; } = string.Empty;

    public DateOnly Startdatum { get; set; }

    public DateOnly Einddatum { get; set; }

    public ICollection<Avond> Avonden { get; set; } = new List<Avond>();

    public class Models
    {
    }
}