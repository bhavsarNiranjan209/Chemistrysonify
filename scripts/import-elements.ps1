# Rebuild the offline catalog from reviewed source snapshots (PowerShell 5.1+).
param(
    [Parameter(Mandatory)][string]$PubChemJson,
    [Parameter(Mandatory)][string]$CiaawHtml,
    [Parameter(Mandatory)][string]$PeriodicaCsv
)
$ErrorActionPreference = 'Stop'
$culture = [Globalization.CultureInfo]::InvariantCulture
function Read-Number($value) {
    if ($value -match '^\d+(?:\.\d+)?$') { return [double]::Parse($value, $culture) }
    return $null
}

$table = (Get-Content -Raw -Encoding UTF8 -LiteralPath $PubChemJson | ConvertFrom-Json).Table
$positions = Import-Csv -Encoding UTF8 -LiteralPath $PeriodicaCsv
$weights = @{}
$html = Get-Content -Raw -Encoding UTF8 -LiteralPath $CiaawHtml
foreach ($match in [regex]::Matches($html, '<tr><td>\d+</td><td>([A-Z][a-z]?)</td><td>.*?</td><td>(.*?)</td>')) {
    $weightText = [Net.WebUtility]::HtmlDecode($match.Groups[2].Value).Trim()
    $central = [regex]::Match($weightText, '^\d+(?:\.\d+)?')
    $weights[$match.Groups[1].Value] = Read-Number $central.Value
}
if ($weights.Count -ne 118) { throw 'Unexpected CIAAW schema or coverage' }
$shellsBySymbol = @{}
$records = foreach ($row in $table.Row) {
    $source = @{}
    for ($i = 0; $i -lt $table.Columns.Column.Count; $i++) {
        $source[$table.Columns.Column[$i]] = $row.Cell[$i]
    }
    $number = [int]$source.AtomicNumber
    $symbol = $source.Symbol
    $position = $positions[$number - 1]
    if ($position.Symbol -cne $symbol) { throw "Element position mismatch for $symbol" }

    # Use the published compressed configuration, expanding the noble-gas core
    # before summing occupancy by shell. Exclude unverified superheavy entries.
    $configuration = $null
    $shells = $null
    if ($number -lt 103 -and $source.ElectronConfiguration -and $source.ElectronConfiguration -notmatch 'predicted|calculated') {
        $configuration = $source.ElectronConfiguration
        $occupancy = [int[]]::new(7)
        if ($configuration -match '^\[([A-Z][a-z]?)\]') {
            $core = $shellsBySymbol[$Matches[1]]
            $core.CopyTo($occupancy, 0)
        }
        foreach ($orbital in [regex]::Matches($configuration, '([1-7])[spdf](\d+)')) {
            $occupancy[[int]$orbital.Groups[1].Value - 1] += [int]$orbital.Groups[2].Value
        }
        $shells = [int[]]@($occupancy | Where-Object { $_ -gt 0 })
        if (($shells | Measure-Object -Sum).Sum -ne $number) { throw "Electron count mismatch for $symbol" }
        $shellsBySymbol[$symbol] = $shells
    }

    $year = $source.YearDiscovered
    if ($year -match '^\d+$') { $year = [int]$year }
    $discoverer = $null
    if ($position.DiscoveredBy -and "$year" -eq $position.Discovery) { $discoverer = $position.DiscoveredBy }
    $state = $null
    if ($source.StandardState -in 'Solid','Liquid','Gas' -and $number -lt 100) { $state = $source.StandardState }
    $melting = Read-Number $source.MeltingPoint
    $boiling = Read-Number $source.BoilingPoint
    if ($symbol -in 'C','As','He','At','Fr' -or $number -ge 100) { $melting = $null }
    if ($symbol -in 'C','As' -or $number -ge 100) { $boiling = $null }

    [ordered]@{
        number = $number
        symbol = $symbol
        name = $source.Name
        weight = $weights[$symbol]
        group = Read-Number $position.Group
        period = [int]$position.Period
        block = $position.Block
        category = $source.GroupBlock
        configuration = $configuration
        shells = $shells
        state = $state
        electronegativity = Read-Number $source.Electronegativity
        melting = $melting
        boiling = $boiling
        density = Read-Number $source.Density
        radius = Read-Number $source.AtomicRadius
        ionization = Read-Number $source.IonizationEnergy
        year = $year
        discoverer = $discoverer
        description = "$($source.Name) belongs to period $($position.Period) and has atomic number $number."
    }
}
if ($records.Count -ne 118) { throw 'Unexpected PubChem coverage' }
$dataDirectory = Join-Path (Split-Path $PSScriptRoot) 'src/data'
[void][IO.Directory]::CreateDirectory($dataDirectory)
$json = ConvertTo-Json -InputObject @($records) -Depth 4
[IO.File]::WriteAllText((Join-Path $dataDirectory 'elements.json'), "$json`n", [Text.UTF8Encoding]::new($false))
