"""Effective Windows firewall policy for the native service handoff interpreter."""

from __future__ import annotations

import os
import subprocess
from pathlib import Path
from typing import Final


class WindowsFirewallNetworkProbe:
    """Require one exact enabled outbound block for the candidate interpreter."""

    rule_name: Final = "VoxLeaf TTS Benchmark Offline"

    def active(self, candidate_python: Path) -> bool:
        try:
            expected = candidate_python.resolve(strict=True)
        except OSError:
            return False
        script = (
            "$ErrorActionPreference='Stop';"
            "$expected=[Environment]::GetEnvironmentVariable("
            "'VOXLEAF_BENCHMARK_CANDIDATE_PYTHON');"
            "$profiles=@(Get-NetFirewallProfile -PolicyStore ActiveStore);"
            "if($profiles.Count -ne 3 -or @($profiles|Where-Object {$_.Enabled -ne 'True'}).Count "
            "-or (@($profiles.Name|Sort-Object) -join ',') -ne 'Domain,Private,Public' "
            "-or (Get-Service MpsSvc).Status -ne 'Running'){ 'false';exit };"
            "$rules=Get-NetFirewallRule -DisplayName 'VoxLeaf TTS Benchmark Offline' "
            "-PolicyStore ActiveStore -ErrorAction Stop|Where-Object {"
            "$_.Enabled -eq 'True' -and $_.Direction -eq 'Outbound' "
            "-and $_.Action -eq 'Block' -and $_.Profile -eq 'Any' -and $_.PrimaryStatus -eq 'OK'};"
            "$matches=@($rules|Where-Object {"
            "$apps=@($_|Get-NetFirewallApplicationFilter);"
            "$apps.Count -eq 1 -and [String]::Equals($apps[0].Program,$expected,"
            "[StringComparison]::OrdinalIgnoreCase)});"
            "if($matches.Count -ne 1){'false';exit};"
            "$address=@($matches[0]|Get-NetFirewallAddressFilter);"
            "$port=@($matches[0]|Get-NetFirewallPortFilter);"
            "$service=@($matches[0]|Get-NetFirewallServiceFilter);"
            "$interface=@($matches[0]|Get-NetFirewallInterfaceFilter);"
            "$type=@($matches[0]|Get-NetFirewallInterfaceTypeFilter);"
            "if($address.Count -eq 1 -and $port.Count -eq 1 -and $service.Count -eq 1 "
            "-and $interface.Count -eq 1 -and $type.Count -eq 1 "
            "-and ($address[0].LocalAddress -join ',') -eq 'Any' "
            "-and ($address[0].RemoteAddress -join ',') -eq 'Any' "
            "-and $port[0].Protocol -eq 'Any' "
            "-and ($port[0].LocalPort -join ',') -eq 'Any' "
            "-and ($port[0].RemotePort -join ',') -eq 'Any' "
            "-and $service[0].Service -eq 'Any' "
            "-and ($interface[0].InterfaceAlias -join ',') -eq 'Any' "
            "-and $type[0].InterfaceType -eq 'Any'){'true'}else{'false'}"
        )
        environment = os.environ.copy()
        environment["VOXLEAF_BENCHMARK_CANDIDATE_PYTHON"] = str(expected)
        try:
            result = subprocess.run(
                (
                    "powershell.exe",
                    "-NoLogo",
                    "-NoProfile",
                    "-NonInteractive",
                    "-Command",
                    script,
                ),
                check=True,
                capture_output=True,
                text=True,
                timeout=20,
                env=environment,
            )
        except (OSError, subprocess.SubprocessError):
            return False
        return result.stdout.strip() == "true"
