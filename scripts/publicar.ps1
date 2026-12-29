param([string]$Message = ('Atualiza Pavuna Private - ' + (Get-Date -Format 'yyyy-MM-dd HH:mm')))

$ErrorActionPreference = 'Stop'
$repositoryPath = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repositoryPath
try {
    & git add --all
    if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel preparar os arquivos.' }
    $staged = @(& git diff --cached --name-only)
    if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel conferir os arquivos preparados.' }
    foreach ($file in $staged) {
        if ($file -match '^\.env($|\.)' -and $file -ne '.env.example') { throw "Arquivo privado fora do permitido: $file" }
        if ($file -match '^database/' -and $file -ne 'database/.gitkeep') { throw "Dados locais fora do permitido: $file" }
        if ($file -match '^assets/(auth/(?!\.gitkeep$)|temp/|local/)') { throw "Arquivo privado fora do permitido: $file" }
    }
    if ($staged.Count -gt 0) {
        & git commit -m $Message
        if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel criar o commit.' }
    }
    & git push origin main
    if ($LASTEXITCODE -ne 0) { throw 'O envio falhou. Confira o login do GitHub e a conexao.' }
    Write-Output 'Publicado. O celular buscara a nova versao na proxima verificacao.'
}
finally { Pop-Location }
