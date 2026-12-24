$ErrorActionPreference = 'Stop'
$first = Read-Host 'New local reviewer password (8-128 characters)' -AsSecureString
$second = Read-Host 'Confirm new password' -AsSecureString
$firstPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($first)
$secondPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($second)
try {
    $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($firstPointer)
    $confirmation = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($secondPointer)
    if ($password -cne $confirmation) { throw 'Passwords do not match. Nothing was changed.' }
    [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($password)) | node 'scripts/reset-reviewer-password.js'
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($firstPointer)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($secondPointer)
    Remove-Variable password,confirmation -ErrorAction SilentlyContinue
}
