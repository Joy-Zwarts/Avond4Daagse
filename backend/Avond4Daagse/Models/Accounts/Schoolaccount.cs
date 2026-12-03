    using System.Text.Json.Serialization;

    namespace Avond4Daagse.Models;

    public class Schoolaccount
    {
        public int AccountId { get; set; }

        public int SchoolId { get; set; }
        public string BestuurslidNummer { get; set; } = string.Empty;

        [JsonIgnore]
        public Account? Account { get; set; }

        [JsonIgnore]
        public School? School { get; set; }
    }