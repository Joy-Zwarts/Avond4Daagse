using System.Text.Json.Serialization;

namespace Avond4Daagse.Models;

public class Routes
{
    public int RouteId { get; set; }
    public string Startlocatie { get; set; } = string.Empty;
    public string Eindlocatie { get; set; } = string.Empty;
    public decimal RouteLengte { get; set; }
    public string KorteBeschrijving { get; set; } = string.Empty;
    public string Routebeschrijving { get; set; } = string.Empty;
    public string? RoutePdf { get; set; }

    [JsonIgnore]
    public ICollection<AvondRoute> AvondRoutes { get; set; } = new List<AvondRoute>();

    [JsonIgnore]
    public ICollection<RouteVoorziening> RouteVoorzieningen { get; set; } = new List<RouteVoorziening>();

    [JsonIgnore]
    public ICollection<Tussenstop> Tussenstops { get; set; } = new List<Tussenstop>();
}