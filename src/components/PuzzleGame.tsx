import { useState, useEffect, useCallback, useRef } from "react";
import { Heart, Clock, Trophy, Users, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import weddingImage from "@/assets/wedding-puzzle.jpg";

interface PuzzlePiece {
  id: number;
  correctPosition: number;
  currentPosition: number | null;
  imageX: number;
  imageY: number;
}

const GRID_COLS = 4;
const GRID_ROWS = 3;
const GAME_TIME = 30 * 60; // 30 minutes in seconds

export const PuzzleGame = () => {
  const [gameState, setGameState] = useState<"waiting" | "playing" | "submitted" | "success">("waiting");
  const [timeLeft, setTimeLeft] = useState(GAME_TIME);
  const [player1Pieces, setPlayer1Pieces] = useState<PuzzlePiece[]>([]);
  const [player2Pieces, setPlayer2Pieces] = useState<PuzzlePiece[]>([]);
  const [player1Board, setPlayer1Board] = useState<(number | null)[]>(Array(GRID_COLS * GRID_ROWS / 2).fill(null));
  const [player2Board, setPlayer2Board] = useState<(number | null)[]>(Array(GRID_COLS * GRID_ROWS / 2).fill(null));
  const [draggedPiece, setDraggedPiece] = useState<{ piece: PuzzlePiece; player: 1 | 2 } | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  // Load and process image
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      setImageLoaded(true);
    };
    img.src = weddingImage;
  }, []);

  // Initialize puzzle pieces
  const initializePuzzle = useCallback(() => {
    if (!imageRef.current) return;

    const pieceWidth = imageRef.current.width / GRID_COLS;
    const pieceHeight = imageRef.current.height / GRID_ROWS;
    const totalPieces = GRID_COLS * GRID_ROWS;
    const halfPieces = totalPieces / 2;

    // Left half pieces (for player 1)
    const leftPieces: PuzzlePiece[] = [];
    // Right half pieces (for player 2)
    const rightPieces: PuzzlePiece[] = [];

    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const piece: PuzzlePiece = {
          id: row * GRID_COLS + col,
          correctPosition: col < GRID_COLS / 2 ? row * (GRID_COLS / 2) + col : row * (GRID_COLS / 2) + (col - GRID_COLS / 2),
          currentPosition: null,
          imageX: col * pieceWidth,
          imageY: row * pieceHeight,
        };

        if (col < GRID_COLS / 2) {
          leftPieces.push(piece);
        } else {
          rightPieces.push(piece);
        }
      }
    }

    // Shuffle pieces
    const shuffledLeft = [...leftPieces].sort(() => Math.random() - 0.5);
    const shuffledRight = [...rightPieces].sort(() => Math.random() - 0.5);

    setPlayer1Pieces(shuffledLeft);
    setPlayer2Pieces(shuffledRight);
    setPlayer1Board(Array(halfPieces).fill(null));
    setPlayer2Board(Array(halfPieces).fill(null));
  }, []);

  // Timer
  useEffect(() => {
    if (gameState !== "playing") return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState]);

  const startGame = () => {
    initializePuzzle();
    setTimeLeft(GAME_TIME);
    setGameState("playing");
    toast("🎮 Trò chơi bắt đầu! Hãy ghép hình trong 30 phút!");
  };

  const handleDragStart = (piece: PuzzlePiece, player: 1 | 2) => {
    setDraggedPiece({ piece, player });
  };

  const handleDrop = (slotIndex: number, player: 1 | 2) => {
    if (!draggedPiece || draggedPiece.player !== player) return;

    const { piece } = draggedPiece;
    const pieces = player === 1 ? player1Pieces : player2Pieces;
    const board = player === 1 ? player1Board : player2Board;
    const setBoard = player === 1 ? setPlayer1Board : setPlayer2Board;
    const setPieces = player === 1 ? setPlayer1Pieces : setPlayer2Pieces;

    // Check if slot is empty
    if (board[slotIndex] !== null) {
      setDraggedPiece(null);
      return;
    }

    // Update board
    const newBoard = [...board];
    newBoard[slotIndex] = piece.id;
    setBoard(newBoard);

    // Update piece position
    const newPieces = pieces.map((p) =>
      p.id === piece.id ? { ...p, currentPosition: slotIndex } : p
    );
    setPieces(newPieces);

    setDraggedPiece(null);
  };

  const removePieceFromBoard = (slotIndex: number, player: 1 | 2) => {
    const board = player === 1 ? player1Board : player2Board;
    const pieces = player === 1 ? player1Pieces : player2Pieces;
    const setBoard = player === 1 ? setPlayer1Board : setPlayer2Board;
    const setPieces = player === 1 ? setPlayer1Pieces : setPlayer2Pieces;

    const pieceId = board[slotIndex];
    if (pieceId === null) return;

    const newBoard = [...board];
    newBoard[slotIndex] = null;
    setBoard(newBoard);

    const newPieces = pieces.map((p) =>
      p.id === pieceId ? { ...p, currentPosition: null } : p
    );
    setPieces(newPieces);
  };

  const handleSubmit = () => {
    setGameState("submitted");
    
    // Check if puzzle is correctly assembled
    setTimeout(() => {
      const player1Correct = player1Pieces.every(
        (p) => p.currentPosition === p.correctPosition
      );
      const player2Correct = player2Pieces.every(
        (p) => p.currentPosition === p.correctPosition
      );

      if (player1Correct && player2Correct) {
        setGameState("success");
        toast.success("🎉 Chúc mừng! Hai bạn đã ghép hình thành công!");
      } else {
        toast.error("💔 Chưa đúng! Hãy thử lại nhé!");
        setTimeout(() => {
          setGameState("waiting");
        }, 2000);
      }
    }, 2000);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const renderPuzzlePiece = (piece: PuzzlePiece, width: number, height: number) => {
    if (!imageRef.current) return null;

    const pieceWidth = imageRef.current.width / GRID_COLS;
    const pieceHeight = imageRef.current.height / GRID_ROWS;

    return (
      <div
        className="puzzle-piece relative overflow-hidden"
        style={{ width, height }}
        draggable
        onDragStart={() => {}}
      >
        <div
          className="absolute"
          style={{
            width: imageRef.current.width * (width / pieceWidth),
            height: imageRef.current.height * (height / pieceHeight),
            backgroundImage: `url(${weddingImage})`,
            backgroundSize: `${imageRef.current.width * (width / pieceWidth)}px ${imageRef.current.height * (height / pieceHeight)}px`,
            backgroundPosition: `-${piece.imageX * (width / pieceWidth)}px -${piece.imageY * (height / pieceHeight)}px`,
          }}
        />
      </div>
    );
  };

  if (gameState === "success") {
    return (
      <div className="fixed inset-0 z-50">
        <iframe
          src="/heart-animation.html"
          className="w-full h-full border-0"
          title="Celebration"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-soft py-8 px-4">
      {/* Header */}
      <div className="text-center mb-8 animate-fade-in">
        <h1 className="romantic-title mb-4">💕 Ghép Hình Tình Yêu 💕</h1>
        <p className="romantic-subtitle">Trò chơi đám cưới - Ghép 2 nửa yêu thương</p>
      </div>

      {gameState === "waiting" && (
        <div className="max-w-2xl mx-auto text-center animate-fade-in">
          <div className="player-card mb-8">
            <div className="mb-6">
              <Heart className="w-20 h-20 mx-auto text-primary heart-float" />
            </div>
            <h2 className="font-serif text-2xl mb-4 text-foreground">Hướng dẫn chơi</h2>
            <div className="text-muted-foreground space-y-2 mb-6">
              <p>🧩 Ảnh sẽ được chia làm 2 phần cho 2 người chơi</p>
              <p>⏱️ Mỗi người có 30 phút để ghép các mảnh ghép</p>
              <p>🎯 Kéo thả các mảnh ghép vào đúng vị trí</p>
              <p>💑 Khi cả 2 hoàn thành, tình yêu sẽ được ghép lại!</p>
            </div>
            
            {imageLoaded && (
              <div className="mb-6">
                <p className="text-sm text-muted-foreground mb-2">Ảnh gốc:</p>
                <img
                  src={weddingImage}
                  alt="Wedding"
                  className="max-w-full h-auto rounded-lg shadow-soft mx-auto"
                  style={{ maxHeight: "200px" }}
                />
              </div>
            )}

            <Button onClick={startGame} className="btn-romantic" disabled={!imageLoaded}>
              <Play className="w-5 h-5 mr-2" />
              Bắt đầu chơi
            </Button>
          </div>
        </div>
      )}

      {gameState === "playing" && (
        <>
          {/* Timer */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-3 bg-card px-6 py-3 rounded-full shadow-soft">
              <Clock className="w-6 h-6 text-primary" />
              <span className="timer-display">{formatTime(timeLeft)}</span>
            </div>
          </div>

          {/* Game boards */}
          <div className="grid md:grid-cols-2 gap-6 max-w-7xl mx-auto">
            {/* Player 1 */}
            <PlayerBoard
              playerNumber={1}
              pieces={player1Pieces}
              board={player1Board}
              onDragStart={(piece) => handleDragStart(piece, 1)}
              onDrop={(slot) => handleDrop(slot, 1)}
              onRemove={(slot) => removePieceFromBoard(slot, 1)}
              draggedPiece={draggedPiece}
              imageRef={imageRef}
            />

            {/* Player 2 */}
            <PlayerBoard
              playerNumber={2}
              pieces={player2Pieces}
              board={player2Board}
              onDragStart={(piece) => handleDragStart(piece, 2)}
              onDrop={(slot) => handleDrop(slot, 2)}
              onRemove={(slot) => removePieceFromBoard(slot, 2)}
              draggedPiece={draggedPiece}
              imageRef={imageRef}
            />
          </div>

          {/* Submit button */}
          <div className="text-center mt-8">
            <Button onClick={handleSubmit} className="btn-romantic">
              <Trophy className="w-5 h-5 mr-2" />
              Hoàn thành & Ghép lại
            </Button>
          </div>
        </>
      )}

      {gameState === "submitted" && (
        <div className="max-w-2xl mx-auto text-center animate-fade-in">
          <div className="player-card">
            <Heart className="w-24 h-24 mx-auto text-primary animate-heart-beat mb-4" />
            <h2 className="font-serif text-2xl mb-2 text-foreground">Đang ghép lại tình yêu...</h2>
            <p className="text-muted-foreground">Hai mảnh ghép đang được kết nối 💕</p>
          </div>
        </div>
      )}
    </div>
  );
};

interface PlayerBoardProps {
  playerNumber: 1 | 2;
  pieces: PuzzlePiece[];
  board: (number | null)[];
  onDragStart: (piece: PuzzlePiece) => void;
  onDrop: (slotIndex: number) => void;
  onRemove: (slotIndex: number) => void;
  draggedPiece: { piece: PuzzlePiece; player: 1 | 2 } | null;
  imageRef: React.MutableRefObject<HTMLImageElement | null>;
}

const PlayerBoard = ({
  playerNumber,
  pieces,
  board,
  onDragStart,
  onDrop,
  onRemove,
  draggedPiece,
  imageRef,
}: PlayerBoardProps) => {
  const availablePieces = pieces.filter((p) => p.currentPosition === null);
  const pieceSize = 80;
  const slotSize = 100;

  return (
    <div className="player-card animate-fade-in" style={{ animationDelay: `${playerNumber * 100}ms` }}>
      <div className="flex items-center gap-2 mb-4">
        <Users className="w-5 h-5 text-primary" />
        <h3 className="font-serif text-xl text-foreground">
          {playerNumber === 1 ? "👰 Cô dâu" : "🤵 Chú rể"}
        </h3>
      </div>

      {/* Puzzle board */}
      <div className="mb-6">
        <p className="text-sm text-muted-foreground mb-2">Bảng ghép hình:</p>
        <div
          className="grid gap-1 bg-muted p-2 rounded-lg mx-auto"
          style={{
            gridTemplateColumns: `repeat(${GRID_COLS / 2}, ${slotSize}px)`,
            width: "fit-content",
          }}
        >
          {board.map((pieceId, index) => {
            const piece = pieceId !== null ? pieces.find((p) => p.id === pieceId) : null;
            const isActive = draggedPiece?.player === playerNumber && pieceId === null;

            return (
              <div
                key={index}
                className={`puzzle-slot ${isActive ? "puzzle-slot-active" : ""}`}
                style={{ width: slotSize, height: slotSize }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => onDrop(index)}
                onClick={() => piece && onRemove(index)}
              >
                {piece && imageRef.current && (
                  <div
                    className="w-full h-full rounded-lg overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                    style={{
                      backgroundImage: `url(${weddingImage})`,
                      backgroundSize: `${imageRef.current.width * (slotSize / (imageRef.current.width / GRID_COLS))}px ${imageRef.current.height * (slotSize / (imageRef.current.height / GRID_ROWS))}px`,
                      backgroundPosition: `-${piece.imageX * (slotSize / (imageRef.current.width / GRID_COLS))}px -${piece.imageY * (slotSize / (imageRef.current.height / GRID_ROWS))}px`,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Available pieces */}
      <div>
        <p className="text-sm text-muted-foreground mb-2">Các mảnh ghép ({availablePieces.length} còn lại):</p>
        <div className="flex flex-wrap gap-2 justify-center min-h-[100px] bg-muted/50 p-3 rounded-lg">
          {availablePieces.map((piece) => (
            <div
              key={piece.id}
              className="puzzle-piece shadow-soft"
              style={{
                width: pieceSize,
                height: pieceSize,
                backgroundImage: imageRef.current ? `url(${weddingImage})` : undefined,
                backgroundSize: imageRef.current
                  ? `${imageRef.current.width * (pieceSize / (imageRef.current.width / GRID_COLS))}px ${imageRef.current.height * (pieceSize / (imageRef.current.height / GRID_ROWS))}px`
                  : undefined,
                backgroundPosition: imageRef.current
                  ? `-${piece.imageX * (pieceSize / (imageRef.current.width / GRID_COLS))}px -${piece.imageY * (pieceSize / (imageRef.current.height / GRID_ROWS))}px`
                  : undefined,
              }}
              draggable
              onDragStart={() => onDragStart(piece)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default PuzzleGame;
