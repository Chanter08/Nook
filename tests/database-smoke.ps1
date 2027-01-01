# CI only: runs the real API against a disposable SQL Server, including the deployment
# backup and restricted-login scripts. Never point this at a real household database.
$ErrorActionPreference = 'Stop'
# The home server's Windows PowerShell 5.1 puts a byte order mark before piped text. Do the same here.
$OutputEncoding = New-Object System.Text.UTF8Encoding($true)
if ($env:CI -ne 'true') { throw 'This script is only for disposable CI machines.' }
$repo = Split-Path $PSScriptRoot -Parent
$dll = Join-Path $repo 'server/Nook.Api/bin/Release/net9.0/Nook.Api.dll'
$sa = 'Ci' + [Guid]::NewGuid().ToString('N') + '!A'
$work = Join-Path ([System.IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path (Join-Path $work 'wwwroot') -Force | Out-Null
$app = $null

function Assert($condition, $message) { if (!$condition) { throw "FAILED: $message" }; Write-Host "ok - $message" }
function Connection($user, $password) { "Server=localhost,14333;Database=Nook;User Id=$user;Password=$password;Encrypt=False" }
function Api($method, $path, $body) {
    $options = @{ Method = $method; Uri = "http://127.0.0.1:5099$path"; WebSession = $script:session; SkipHttpErrorCheck = $true; StatusCodeVariable = 'status' }
    if ($null -ne $body) { $options.Body = ($body | ConvertTo-Json -Depth 8); $options.ContentType = 'application/json' }
    $result = Invoke-RestMethod @options
    $script:status = $status
    return ,$result
}
function Start-Nook($connection) {
    $env:ConnectionStrings__NookDb = $connection
    $env:ASPNETCORE_URLS = 'http://127.0.0.1:5099'
    $env:Auth__Password = 'ci-household'
    foreach ($key in 'PublicKey', 'PrivateKey', 'Subject') { Set-Item "env:WebPush__$key" 'ci' }
    $script:app = Start-Process dotnet -ArgumentList $dll -WorkingDirectory $work -PassThru -RedirectStandardOutput "$work/app.log" -RedirectStandardError "$work/app.err"
    for ($i = 0; $i -lt 40; $i++) {
        try { if ((Invoke-RestMethod http://127.0.0.1:5099/health -TimeoutSec 3).status -eq 'healthy') { return } } catch { }
        Start-Sleep -Seconds 1
    }
    throw 'Nook did not become healthy.'
}

try {
    & docker run -d --name nook-db -p 127.0.0.1:14333:1433 -e ACCEPT_EULA=Y -e MSSQL_PID=Express -e "MSSQL_SA_PASSWORD=$sa" mcr.microsoft.com/mssql/server:2022-latest | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not start SQL Server.' }
    & docker exec -u 0 nook-db bash -c 'mkdir -p /var/opt/mssql/backup && chown mssql /var/opt/mssql/backup'
    for ($i = 0; $i -lt 60; $i++) {
        & docker exec nook-db bash -c 'SQLCMDPASSWORD=$MSSQL_SA_PASSWORD /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -Q SELECT/**/1' *> $null
        if ($LASTEXITCODE -eq 0) { break }
        Start-Sleep -Seconds 2
    }

    & (Join-Path $repo 'scripts/backup-database.ps1')
    Assert ($LASTEXITCODE -eq 0) 'backup skips a database that does not exist yet'

    $env:ConnectionStrings__NookDb = Connection 'sa' $sa
    & dotnet $dll --migrate
    Assert ($LASTEXITCODE -eq 0) 'all migrations apply to an empty SQL Server'

    1..3 | ForEach-Object { & (Join-Path $repo 'scripts/backup-database.ps1') -Keep 2; Start-Sleep -Seconds 1 }
    $backups = @(& docker exec nook-db bash -c 'ls /var/opt/mssql/backup | grep deploy')
    Assert ($backups.Count -eq 2) 'deployment backups are verified and old ones removed'

    Set-Content -LiteralPath (Join-Path $work '.env') -Value 'KEEP=this'
    $refused = $false
    try { & (Join-Path $repo 'scripts/create-app-login.ps1') -DeployPath $work -Database 'Missing' | Out-Null } catch { $refused = $true }
    Assert $refused 'SQL errors stop the scripts'

    Set-Content -LiteralPath (Join-Path $work '.env') -Value @('KEEP=this', 'SQL_APP_USER=old')
    1..2 | ForEach-Object { & (Join-Path $repo 'scripts/create-app-login.ps1') -DeployPath $work | Out-Null }
    $settings = @{}
    Get-Content -LiteralPath (Join-Path $work '.env') | ForEach-Object { $k, $v = $_ -split '=', 2; $settings[$k] = $v }
    Assert ($settings.KEEP -eq 'this' -and $settings.SQL_APP_USER -eq 'nook_app') 'restricted login is saved without touching other settings'
    $limited = Connection $settings.SQL_APP_USER $settings.SQL_APP_PASSWORD
    $env:ConnectionStrings__NookDb = $limited
    & dotnet $dll --migrate
    Assert ($LASTEXITCODE -eq 0) 'migrations also run with the restricted login'

    Start-Nook $limited
    $script:session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    Api GET '/api/recipes' | Out-Null; Assert ($status -eq 401) 'household data needs the password'
    Api GET '/api/fitness' | Out-Null; Assert ($status -eq 401) 'fitness needs sign-in'
    Api POST '/api/auth/login' @{ password = 'ci-household' } | Out-Null; Assert ($status -eq 200) 'login succeeds'
    $recipes = Api GET '/api/recipes'; Assert ($status -eq 200 -and $recipes.Count -gt 20) 'seeded recipes load'
    Api GET '/api/unknown' | Out-Null; Assert ($status -eq 404) 'unknown API address returns 404'

    $today = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTimeOffset]::UtcNow, 'Europe/Malta').ToString('yyyy-MM-dd')
    $recipe = @{ name = 'CI rice'; servings = 2; mealTypes = @('Dinner'); cuisines = @(); steps = @(@{ instruction = 'Boil' })
        ingredients = @(@{ name = 'CI rice grain'; quantity = 100; unit = 'g' }) }
    $id = (Api POST '/api/recipes' $recipe).id; Assert ($status -eq 201) 'recipe is created'
    $recipe.name = 'CI fried rice'; $recipe.mealTypes = @('Dinner', 'Lunch')
    $recipe.ingredients = @(@{ name = 'CI rice grain'; quantity = 200; unit = 'g' }, @{ name = 'CI egg'; quantity = 2; unit = 'each' })
    1..2 | ForEach-Object { Api PUT "/api/recipes/$id" $recipe | Out-Null; Assert ($status -eq 204) 'recipe is edited' }
    $saved = Api GET "/api/recipes/$id"
    Assert ($saved.name -eq 'CI fried rice' -and $saved.ingredients.Count -eq 2 -and $saved.steps.Count -eq 1 -and $saved.mealTypes.Count -eq 2) 'edited recipe is stored once'

    Api POST "/api/shopping/from-recipe/$id" @{ recipeIngredientIds = @($saved.ingredients[0].id); servings = 3 } | Out-Null
    Assert ((Api GET '/api/shopping').items[0].quantity -eq 300) 'shopping amounts follow the servings'

    $entry = (Api POST '/api/meal-plan' @{ date = $today; mealType = 'Dinner'; recipeId = $id }).id
    Api DELETE "/api/recipes/$id" | Out-Null; Assert ($status -eq 409) 'a planned recipe cannot be removed'
    $items = @($saved.ingredients | ForEach-Object { @{ recipeIngredientId = $_.id; pantryItemId = $null; quantity = 0 } })
    Api POST "/api/recipes/$id/cook" @{ servings = 2; mealPlanEntryId = $entry; items = $items } | Out-Null; Assert ($status -eq 200) 'meal is cooked'
    $week = Api GET "/api/meal-plan/week?start=$today"; Assert ($week[0].isCooked -eq $true) 'plan shows the meal as cooked'
    $history = Api GET "/api/recipes/$id/cooks"
    Assert ((Invoke-WebRequest "http://127.0.0.1:5099/api/recipes/$id/cooks" -WebSession $session).Content -match '"cookedAtUtc":"[^"]+Z"') 'stored times are sent as UTC'
    Api DELETE "/api/meal-plan/$entry" | Out-Null
    Api DELETE "/api/recipes/$id" | Out-Null; Assert ($status -eq 204) 'recipe is removed'

    $chore = Api POST '/api/chores' @{ title = 'CI chore'; recurrence = 'Monthly'; dueDate = '2027-01-31' }
    $chore = Api PATCH "/api/chores/$($chore.id)/complete"; Assert ($chore.dueDate -eq '2027-02-28') 'monthly chore moves to a shorter month'
    $chore = Api PATCH "/api/chores/$($chore.id)/complete"; Assert ($chore.dueDate -eq '2027-03-31') 'and returns to its original day'

    $plant = (Api POST '/api/plants' @{ name = 'CI basil' }).id; Assert ($status -eq 201) 'plant is created'
    $photo = Join-Path $work 'photo.png'; [System.IO.File]::WriteAllBytes($photo, [Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='))
    $upload = & curl -s -b "nook-session=$($session.Cookies.GetCookies('http://127.0.0.1:5099')['nook-session'].Value)" -F "image=@$photo;type=image/png" -F 'notes=ci' "http://127.0.0.1:5099/api/plants/$plant/observations" | ConvertFrom-Json
    $stored = Join-Path $work ('wwwroot' + $upload.imageUrl)
    Assert (Test-Path -LiteralPath $stored) 'plant photo is stored'
    Api DELETE "/api/plants/$plant" | Out-Null
    Assert ($status -eq 204 -and !(Test-Path -LiteralPath $stored)) 'removing a plant removes its photos'

    foreach ($path in @('/api/pantry', '/api/household/expenses', '/api/household/maintenance', '/api/household/readings', "/api/meal-plan/suggestions?date=$today&today=$today&mode=available")) {
        Api GET $path | Out-Null; Assert ($status -eq 200) "GET $path"
    }

    Api GET '/api/fitness' | Out-Null; Assert ($status -eq 403) 'fitness needs a personal login, not the shared password'

    # Household: the owner sets it up, invites someone, and removes them again.
    function New-Session { New-Object Microsoft.PowerShell.Commands.WebRequestSession }
    $setup = @{ householdName = 'CI home'; displayName = 'Owner'; username = 'Owner'; password = 'owner password' }
    $shared = $session; $script:session = New-Session
    Api POST '/api/auth/setup' $setup | Out-Null; Assert ($status -eq 401) 'setup needs the shared password'
    $script:session = $shared
    Api POST '/api/auth/setup' $setup | Out-Null; Assert ($status -eq 200) 'household is set up'
    $owner = $session
    Assert ((Api GET '/api/recipes').Count -gt 20) 'the owner keeps the existing data'
    $code = (Api POST '/api/members/invites').code; Assert ($status -eq 200) 'owner invites'

    $script:session = New-Session
    Api GET '/api/recipes' | Out-Null; Assert ($status -eq 401) 'everyone else must sign in'
    Api POST '/api/push/native/android' @{ token = 'x' } | Out-Null; Assert ($status -eq 401) 'an unknown phone cannot ask for reminders'
    $join = @{ code = $code; displayName = 'Sam'; username = 'sam'; password = 'member password' }
    Api POST '/api/auth/join' $join | Out-Null; Assert ($status -eq 200) 'the invite works'
    $member = $session
    $join.username = 'other'; Api POST '/api/auth/join' $join | Out-Null; Assert ($status -eq 404) 'the invite works only once'
    Api POST '/api/members/invites' | Out-Null; Assert ($status -eq 403) 'a member cannot invite'
    $push = Api POST '/api/push/subscriptions' @{ endpoint = 'https://fcm.googleapis.com/ci'; keys = @{ p256dh = 'ci'; auth = 'ci' } }
    Assert ($status -eq 200) 'member registers for reminders'
    $device = @{ 'X-Push-Token' = $push.token }; $deviceUrl = "http://127.0.0.1:5099/api/push/subscriptions/$($push.id)"
    Invoke-RestMethod $deviceUrl -Headers $device -SkipHttpErrorCheck -StatusCodeVariable found | Out-Null; Assert ($found -eq 200) 'reminder device exists'

    $samId = (Api GET '/api/fitness').user; Assert ($status -eq 200) 'a member has a fitness log'
    Api PATCH '/api/fitness/profile' @{ user = $samId; set = @{ height = 180; start = 95; goal = 85; startDate = '2027-01-04' } } | Out-Null; Assert ($status -eq 200) 'fitness plan is saved'
    Api PATCH "/api/fitness/days/$today" @{ user = $samId; set = @{ w = 94.5; 's.ex.press.kg' = 50; 'pain.calf-l' = @{ v = 3 } } } | Out-Null; Assert ($status -eq 200) 'a fitness day is saved'
    Assert ((Api PATCH "/api/fitness/days/$today" @{ user = $samId; set = @{ 's.ex.press.r' = 10 } }).s.ex.press.kg -eq 50) 'later changes are added to the day'
    Api PATCH "/api/fitness/days/$today" @{ user = $samId; set = @{ w = 5 } } | Out-Null; Assert ($status -eq 400) 'impossible values are refused'
    $gym = @(@{ start = '2026-10-05T18:30'; title = 'Push'; exercises = @(@{ name = 'Bench Press (Dumbbell)'; sets = @(@{ kg = 20; reps = 10 }) }) })
    foreach ($round in 1..2) { Api PUT '/api/fitness/workouts' @{ user = $samId; workouts = $gym } | Out-Null; Assert ($status -eq 204) 'workouts are imported' }
    Assert (@((Api GET '/api/fitness/workouts').workouts).Count -eq 1) 'importing twice keeps one copy'

    $script:session = $owner
    Assert (@((Api GET '/api/fitness/workouts').workouts).Count -eq 0) 'the owner does not get them'
    Api DELETE "/api/fitness/workouts?user=$samId" | Out-Null; Assert ($status -eq 409) 'and cannot remove them'
    $home1 = Api GET '/api/members'; $sam = @($home1.members | Where-Object username -eq 'sam')[0].id
    Api GET "/api/fitness/shared/$samId" | Out-Null; Assert ($status -eq 404) 'the owner cannot open a private fitness log'
    Api PATCH "/api/fitness/days/$today" @{ user = $samId; set = @{ w = 90 } } | Out-Null; Assert ($status -eq 409) 'nobody can write to another log'
    $script:session = $member
    Api PUT "/api/fitness/shares/$($home1.me)" | Out-Null; Assert ($status -eq 204) 'a member shares their log'
    $script:session = $owner
    $shared = (Api GET "/api/fitness/shared/$samId").days.$today
    Assert ($shared.w -eq 94.5) 'and only then the other person can read it'
    Assert ($null -eq $shared.pain) 'pain notes are not part of a shared log'
    Api PUT "/api/fitness/shares/$samId" | Out-Null; Assert ($status -eq 204) 'sharing back works too'
    Assert ($home1.members.Count -eq 2 -and $home1.members[0].role -eq 'Owner') 'owner sees both members'
    Api DELETE "/api/members/$($home1.me)" | Out-Null; Assert ($status -eq 409) 'the last owner stays'
    Api DELETE "/api/members/$sam" | Out-Null; Assert ($status -eq 204) 'owner removes the member'
    $script:session = $member
    Api GET '/api/recipes' | Out-Null; Assert ($status -eq 401) 'the removed member is signed out'
    Invoke-RestMethod $deviceUrl -Headers $device -SkipHttpErrorCheck -StatusCodeVariable found | Out-Null; Assert ($found -eq 404) 'and their reminders stop'

    $reset = (& dotnet $dll --reset-password owner) -join ' '
    Assert ($LASTEXITCODE -eq 0 -and $reset -match 'Reset code for owner: (\S+)') 'the server can create a reset code'
    $script:session = New-Session
    Api POST '/api/auth/join' @{ code = $Matches[1]; password = 'brand new password' } | Out-Null; Assert ($status -eq 200) 'the reset code sets a new password'
    Assert ((Api GET '/api/members').isOwner -eq $true) 'and the owner is back in'
    Write-Host 'Database smoke test passed.'
} catch {
    if (Test-Path "$work/app.log") { Get-Content "$work/app.log" -Tail 60 }
    throw
} finally {
    if ($app -and !$app.HasExited) { $app.Kill() }
    & docker rm -f nook-db *> $null
}
