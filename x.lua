local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local lp = Players.LocalPlayer
local parentGui = (gethui and gethui()) or lp:WaitForChild("PlayerGui")

for _, v in ipairs(parentGui:GetChildren()) do
	if v.Name == "DragSpeedHUD_Fix" then v:Destroy() end
end

local sg = Instance.new("ScreenGui")
sg.Name = "DragSpeedHUD_Fix"
sg.ResetOnSpawn = false
sg.DisplayOrder = 999999
sg.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
sg.Parent = parentGui

local main = Instance.new("Frame")
main.Size = UDim2.fromOffset(300, 155)
main.Position = UDim2.fromScale(0.5, 0.5) - UDim2.fromOffset(150, 77)
main.BackgroundColor3 = Color3.fromRGB(18, 22, 30)
main.BorderSizePixel = 0
main.Active = true
main.Draggable = true
main.ZIndex = 10
main.Parent = sg
Instance.new("UICorner", main).CornerRadius = UDim.new(0, 12)

local stroke = Instance.new("UIStroke", main)
stroke.Color = Color3.fromRGB(0, 210, 255)
stroke.Thickness = 1.5

local function lbl(text, y, h, size, color)
	local t = Instance.new("TextLabel")
	t.Size = UDim2.new(1, -20, 0, h)
	t.Position = UDim2.fromOffset(10, y)
	t.BackgroundTransparency = 1
	t.Text = text
	t.TextColor3 = color or Color3.new(1,1,1)
	t.TextXAlignment = Enum.TextXAlignment.Left
	t.Font = Enum.Enum.Font.GothamBold
	t.TextSize = size
	t.ZIndex = 20
	t.Parent = main
	return t
end

local title = lbl("BIKE DRAG 201M • 1x", 8, 24, 14, Color3.fromRGB(0, 225, 255))
local status = lbl("Xe: Chưa ngồi | 0 SPS", 34, 18, 12, Color3.fromRGB(190, 200, 215))

local mult = 1
local enabled = true

local bar = Instance.new("TextButton")
bar.Size = UDim2.new(1, -20, 0, 22)
bar.Position = UDim2.fromOffset(10, 62)
bar.BackgroundColor3 = Color3.fromRGB(40, 50, 68)
bar.Text = ""
bar.AutoButtonColor = false
bar.ZIndex = 20
bar.Parent = main
Instance.new("UICorner", bar).CornerRadius = UDim.new(1, 0)

local fill = Instance.new("Frame")
fill.Size = UDim2.new(0, 0, 1, 0)
fill.BackgroundColor3 = Color3.fromRGB(0, 210, 255)
fill.BorderSizePixel = 0
fill.ZIndex = 21
fill.Parent = bar
Instance.new("UICorner", fill).CornerRadius = UDim.new(1, 0)

local dragging = false
local function setMult(m)
	mult = math.clamp(math.floor(m + 0.5), 1, 1000)
	local a = math.log(mult) / math.log(1000)
	fill.Size = UDim2.new(a, 0, 1, 0)
	title.Text = "BIKE DRAG 201M • " .. mult .. "x"
end

local function upd(input)
	local a = math.clamp((input.Position.X - bar.AbsolutePosition.X) / math.max(bar.AbsoluteSize.X, 1), 0, 1)
	setMult(1000 ^ a)
end

bar.InputBegan:Connect(function(i)
	if i.UserInputType == Enum.UserInputType.MouseButton1 or i.UserInputType == Enum.UserInputType.Touch then
		dragging = true; upd(i)
	end
end)
UserInputService.InputChanged:Connect(function(i)
	if dragging and (i.UserInputType == Enum.UserInputType.MouseMovement or i.UserInputType == Enum.UserInputType.Touch) then
		upd(i)
	end
end)
UserInputService.InputEnded:Connect(function(i)
	if i.UserInputType == Enum.UserInputType.MouseButton1 or i.UserInputType == Enum.UserInputType.Touch then
		dragging = false
	end
end)

local function mkBtn(txt, x, w, col, cb)
	local b = Instance.new("TextButton")
	b.Size = UDim2.fromOffset(w, 34)
	b.Position = UDim2.fromOffset(x, 102)
	b.BackgroundColor3 = col
	b.Text = txt
	b.TextColor3 = Color3.new(1,1,1)
	b.Font = Enum.Enum.Font.GothamBold
	b.TextSize = 12
	b.ZIndex = 20
	b.Parent = main
	Instance.new("UICorner", b).CornerRadius = UDim.new(0, 8)
	b.MouseButton1Click:Connect(cb)
end

mkBtn("1x", 10, 56, Color3.fromRGB(55,65,85), function() setMult(1) end)
mkBtn("1000x", 72, 86, Color3.fromRGB(220,55,95), function() setMult(1000) end)
mkBtn("ON/OFF", 164, 126, Color3.fromRGB(22,163,74), function() enabled = not enabled end)

local function getSeat()
	local h = lp.Character and lp.Character:FindFirstChildOfClass("Humanoid")
	local p = h and h.SeatPart
	return (p and (p:IsA("VehicleSeat") or p:IsA("Seat"))) and p or nil
end

RunService.Heartbeat:Connect(function(dt)
	local seat = getSeat()
	if not seat then
		status.Text = "Xe: Chưa ngồi | 0 SPS"
		return
	end
	local v = seat.AssemblyLinearVelocity
	status.Text = string.format("Xe: %s | %.0f SPS", seat.Name, v.Magnitude)
	if enabled and mult > 1 then
		local dir = v.Magnitude > 1 and v.Unit or seat.CFrame.LookVector
		local nextSpd = math.min(v.Magnitude + mult * 2 * dt, 12000)
		seat.AssemblyLinearVelocity = dir * nextSpd
	end
end)
setMult(1)
