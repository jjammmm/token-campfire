# Codex와 Claude Code 기록에서 "일하는 중인지", "출력 토큰 수", "한도가 풀리는 시각"만 뽑아 한 줄씩 내보낸다.
# 대화 내용, 파일 이름, 프로젝트 이름은 내보내지 않는다.
# 출력: r 도구 있음 | t 오늘합계 | n 마지막으로 일한 시각 | g 번호 도구(생성 시작) | u 번호 도구 토큰 | w 번호(도구 실행) | i 번호(끝) | l 도구 풀리는 시각(한도를 다 씀) | h
use strict; use warnings; use File::Find; use Time::HiRes 'sleep'; use Time::Local 'timegm'; use POSIX ();
$| = 1; $SIG{PIPE} = 'DEFAULT';
my $home = shift // $ENV{HOME};
my %root = (x => ($ENV{CODEX_HOME} || "$home/.codex") . '/sessions', c => ($ENV{CLAUDE_CONFIG_DIR} || "$home/.claude") . '/projects');
my (%file, %seen, %use, %limit, $count); my ($boot, $today, $dirty, $day, $work) = (1, 0, 0, 0, 0);

sub say_ { print join("\t", @_), "\n" }
sub midnight { my @t = localtime; POSIX::mktime(0, 0, 0, @t[3, 4, 5], 0, 0, -1) }
sub stamp { $_[0] =~ /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)/ ? timegm($6, $5, $4, $3, $2 - 1, $1) : 0 }
sub num { my ($s, $k) = @_; $s =~ /"$k":(\d+)/ ? $1 : 0 }

sub used { my ($f, $n, $t) = @_; return if $n <= 0 || ($f->{born} && $t < $f->{born} - 2); # 복사된 옛 기록은 세지 않는다
  $work = $t if $t > $work; $use{$f->{src}} = $t if $t > ($use{$f->{src}} || 0);
  if (!$boot && $t >= time - 120) { say_('u', $f->{id}, $f->{src}, $n) } elsif ($t >= midnight()) { $today += $n; $dirty = 1 } }
sub phase { my ($f, $p, $t) = @_; my $old = $f->{phase}; ($f->{phase}, $f->{at}) = ($p, $t); $work = $t if $t > $work;
  say_($p, $f->{id}, $f->{src}) if !$boot && $t >= time - 120 && ($p ne $old) }

# 한도: 풀리는 시각까지 기억한다. 그 뒤에 토큰을 쓴 기록이 있으면 이미 풀린 것이다
sub limit { my ($s, $t, $until) = @_; return if $until <= time || ($limit{$s} && $limit{$s}[0] > $t); $limit{$s} = [$t, $until]; blocked($s) if !$boot }
sub blocked { my $s = shift; my $l = $limit{$s} or return; say_('l', $s, $l->[1]) if $l->[1] > time && ($use{$s} || 0) <= $l->[0] }
sub clock { my ($s, $t) = @_; my @n = localtime $t; my ($h, $m, $timed) = (0, 0, 0); # "3:45pm", "Mon 12:00am", "Oct 9, 5pm" → 그 뒤로 처음 오는 시각
  if ($s =~ /(\d\d?)(?::(\d\d))?\s*([ap])m/i) { ($h, $m, $timed) = ($1 % 12 + (lc $3 eq 'p' ? 12 : 0), $2 || 0, 1) }
  my $at = sub { POSIX::mktime(0, $m, $h, $n[3] + $_[0], $n[4], $n[5], 0, 0, -1) };
  if ($s =~ /\b(sun|mon|tue|wed|thu|fri|sat)/i) { my $d = (index('sunmontuewedthufrisat', lc $1) / 3 - $n[6]) % 7; my $u = $at->($d); return $u > $t ? $u : $at->($d + 7) }
  if ($s =~ /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.? (\d\d?)\b/i) { my ($mon, $d) = (index('janfebmaraprmayjunjulaugsepoctnovdec', lc $1) / 3, $2); my $u = POSIX::mktime(0, $m, $h, $d, $mon, $n[5], 0, 0, -1); return $u > $t ? $u : POSIX::mktime(0, $m, $h, $d, $mon, $n[5] + 1, 0, 0, -1) }
  return 0 if !$timed; my $u = $at->(0); $u > $t ? $u : $at->(1) }
sub spent { my ($l, $t) = @_; my ($m) = $l =~ /"text":"((?:[^"\\]|\\.)*)"/; # Claude Code가 직접 남긴 안내만 본다 (AI의 말이 아니다)
  return if !defined $m || $m =~ /not your usage limit|temporarily/i || $m !~ /(?:hit|reached) your [\w' -]*limit|limit reached/i;
  my $u = $m =~ /\|(\d{10})\b/ ? $1 : $m =~ /resets?(?: at| on)? ([^("\\]+)/i ? clock($1, $t) : 0; $u = $t + 5 * 3600 if $u <= $t || $u > $t + 40 * 86400; limit('c', $t, $u) }

sub claude { my ($f, $l) = @_; my $i = rindex($l, '"timestamp":"'); return if $i < 0; my $t = stamp(substr($l, $i + 13, 20)); my $u = rindex($l, '"usage":{');
  if ($u >= 0 && index($l, '"role":"assistant"') >= 0) {
    if (index($l, '"model":"<synthetic>"') >= 0) { phase($f, 'i', $t); return spent($l, $t) }
    my $n = num(substr($l, $u, 1500), 'output_tokens'); my ($id) = $l =~ /"id":"(msg_[^"]+)"/; ($id) = $l =~ /"requestId":"([^"]+)"/ unless $id; $id ||= "$f->{id}:$i";
    ($f->{msg}, $f->{run}) = ($id, {}) if $f->{msg} ne $id; $f->{run}{$1} = 1 while $l =~ /"type":"tool_use","id":"([^"]+)"/g; # 이 응답이 부른 도구들
    my $d = $n - ($seen{$id} || 0); if ($d > 0) { $seen{$id} = $n; used($f, $d, $t) } # 같은 응답이 여러 줄로 나뉘어 와도 늘어난 만큼만
    my ($stop) = $l =~ /.*"stop_reason":(?:"(\w+)"|null)/;
    phase($f, !defined $stop ? ($l =~ /"type":"tool_use"/ ? 'w' : 'g') : $stop eq 'tool_use' ? 'w' : $stop eq 'pause_turn' ? 'g' : 'i', $t);
  } elsif (index($l, '"role":"user"') >= 0) {
    return if $l =~ /"isMeta":true/ || $l =~ /"content":"<(?:command-|local-command|bash-)/;
    my ($stop, $back) = ($l =~ /"(?:text|content)":"\[Request interrupted by user/, 0); while ($l =~ /"tool_use_id":"([^"]+)"/g) { delete $f->{run}{$1}; $back = 1 }
    $f->{run} = {} if $stop || !$back; phase($f, $stop ? 'i' : %{$f->{run}} ? 'w' : 'g', $t); # 도구를 여러 개 부르면 모두 끝나야 다시 쓰기 시작한다
  } }

sub codex { my ($f, $l) = @_; my $i = index($l, '"timestamp":"'); return if $i < 0; my $t = stamp(substr($l, $i + 13, 20)); my ($a, $b, $id);
  if (index($l, '"type":"session_meta"') >= 0) { $f->{born} ||= $t }
  elsif (index($l, '"type":"token_usage_record"') >= 0) { $f->{modern} = 1; $a = index($l, '"usage":{'); return if $a < 0; ($id) = $l =~ /"response_id":"([^"]+)"/;
    return if $id && $seen{$id}++; used($f, num(substr($l, $a, 500), 'output_tokens'), $t); phase($f, 'w', $t) }
  elsif (index($l, '"type":"token_count"') >= 0) { count_($f, $l, $t); full($l, $t) }
  elsif ($l =~ /"payload":\{"type":"(?:task_complete|turn_aborted)"/) { $f->{run} = {}; phase($f, 'i', $t) }
  elsif ($l =~ /"payload":\{"type":"\w+_call"/) { $f->{run}{$1} = 1 if $l =~ /"call_id":"([^"]+)"/ }
  elsif ($l =~ /"payload":\{"type":"\w+_output"/) { delete $f->{run}{$1} if $l =~ /"call_id":"([^"]+)"/; phase($f, 'g', $t) if !%{$f->{run}} }
  elsif ($l =~ /"payload":\{"type":"(?:task_started|user_message)"/) { $f->{run} = {}; phase($f, 'g', $t) } }
sub count_ { my ($f, $l, $t) = @_; return if $f->{modern}; my ($a, $b) = (index($l, '"total_token_usage":{'), index($l, '"last_token_usage":{')); return if $a < 0 || $b < 0;
  my $sum = num(substr($l, $a, 400), 'total_tokens'); return if defined $f->{sum} && $f->{sum} == $sum; $f->{sum} = $sum; # 같은 합계가 다시 오면 중복
  used($f, num(substr($l, $b, 400), 'output_tokens'), $t); phase($f, 'w', $t) }
sub full { my ($l, $t) = @_; my $until = 0; # Codex는 쓴 비율을 숫자로 남긴다. 100%면 다 쓴 것이다
  while ($l =~ /"(?:primary|secondary)":\{([^{}]*)\}/g) { my $w = $1; my ($p) = $w =~ /"used_percent":([\d.]+)/; next if !defined $p || $p < 100; my $u = $w =~ /"resets_at":(\d+)/ ? $1 : $w =~ /"resets_in_seconds":(\d+)/ ? $t + $1 : $t + 5 * 3600; $until = $u if $u > $until }
  limit('x', $t, $until) if $until }

sub logs { my $see = shift; for my $s (qw(x c)) { my $r = $root{$s}; next unless -d $r; find({ no_chdir => 1, wanted => sub { return if !/\.jsonl$/ || $file{$_}; my @s = stat; $see->($_, $s, $s[9], $s[7]) if @s } }, $r) } }
sub take { my ($p, $s, $off) = @_; $file{$p} = { id => ++$count, src => $s, off => $off, phase => 'i', at => 0, msg => '', run => {} } }
sub scan { my $since = shift; logs(sub { my ($p, $s, $m) = @_; take($p, $s, 0) if $m >= $since }) } # 최근에 바뀐 기록 파일을 찾는다
sub follow { my ($p, $f) = @_; my $z = -s $p; return unless defined $z; $f->{off} = 0 if $z < $f->{off}; return if $z == $f->{off};
  open my $h, '<:raw', $p or return; seek $h, $f->{off}, 0;
  while (my $l = <$h>) { last if substr($l, -1) ne "\n"; $f->{off} += length $l; $f->{src} eq 'c' ? claude($f, $l) : codex($f, $l) } }

say_('r', $_, -d $root{$_} ? 1 : 0) for qw(x c);
# 켤 때: 오늘 기록은 모두, 지난 여드레 기록은 가장 최근 것 몇 개의 끝부분만 읽는다 (마지막으로 일한 때와 아직 안 풀린 한도를 알려고)
$day = midnight(); my %old; logs(sub { my ($p, $s, $m, $z) = @_; if ($m >= $day) { take($p, $s, 0) } elsif ($m >= time - 8 * 86400) { push @{$old{$s}}, [$m, $p, $z] } });
for my $s (keys %old) { my @o = sort { $b->[0] <=> $a->[0] } @{$old{$s}}; for my $o (splice @o, 0, 6) { my $off = $o->[2] > 131072 ? $o->[2] - 131072 : 0; if ($off && open my $h, '<:raw', $o->[1]) { seek $h, $off, 0; my $l = <$h>; $off += length($l // ''); close $h } take($o->[1], $s, $off) } }
follow($_, $file{$_}) for keys %file;
$boot = 0; say_('t', $today); say_('n', $work); blocked($_) for qw(x c); $dirty = 0;
for (values %file) { say_('g', $_->{id}, $_->{src}) if $_->{phase} eq 'g' && $_->{at} >= time - 180 }
for (my $n = 1; ; $n++) { sleep .4;
  if ($n % 8 == 0) { scan(time - 900); if (midnight() != $day) { $day = midnight(); $today = 0; $dirty = 1 } } follow($_, $file{$_}) for keys %file;
  if ($dirty) { say_('t+', $today); $dirty = 0 } say_('h') if $n % 25 == 0 }
